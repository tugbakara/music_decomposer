import shutil
import os
import glob
import subprocess
import torch
import torchaudio
from pathlib import Path
from fastapi import FastAPI, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager
import warnings
from groq import Groq
from dotenv import load_dotenv

load_dotenv()

if torch.cuda.is_available():
    torch.backends.cudnn.benchmark = True
    torch.backends.cudnn.deterministic = False

warnings.filterwarnings("ignore")

GROQ_API_KEY = os.getenv("GROQ_API_KEY")

BASE_DIR = Path(__file__).resolve().parent
UPLOAD_DIR = BASE_DIR / "temp_audio"
SEPARATED_DIR = UPLOAD_DIR / "separated"
MODEL_DIR = BASE_DIR / "models"

UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
SEPARATED_DIR.mkdir(parents=True, exist_ok=True)
MODEL_DIR.mkdir(parents=True, exist_ok=True)

models = {}

@asynccontextmanager
async def lifespan(app: FastAPI):
    print("\n[INFO] System starting up...")
    try:
        from audio_separator.separator import Separator
        print("  -> Loading RoFormer model into memory...")
        sep = Separator(
            output_dir=str(SEPARATED_DIR / "roformer"),
            output_format="wav",
            model_file_dir=str(MODEL_DIR)
        )
        sep.load_model(model_filename="model_bs_roformer_ep_317_sdr_12.9755.ckpt")
        models["roformer"] = sep
        print("  [+] RoFormer loaded successfully (RAM cached).")
    except Exception as e:
        print(f"  [!] Failed to load RoFormer: {e}")

    yield
    print("\n[INFO] Shutting down...")
    models.clear()
    if torch.cuda.is_available():
        torch.cuda.empty_cache()

app = FastAPI(lifespan=lifespan)

app.add_middleware(
    CORSMiddleware, 
    allow_origins=["*"], 
    allow_methods=["*"], 
    allow_headers=["*"],
)
app.mount("/audio", StaticFiles(directory=UPLOAD_DIR), name="audio")

DEVICE = "cuda" if torch.cuda.is_available() else "cpu"

try:
    groq_client = Groq(api_key=GROQ_API_KEY)
    print("  [+] Groq Chat Client ready.")
except Exception as e:
    print(f"  [!] Groq Client Error: {e}")
    groq_client = None

@app.post("/chat")
async def chat_endpoint(message: str = Form(...)):
    if not groq_client:
        return {"reply": "Error: Groq Client not active. Check API Key."}
        
    try:
        system_instruction = """
        You are a cool, friendly, and expert music producer sitting in the studio with the user.
        
        TONE & STYLE:
        - Be casual, short, and human-like. (Don't sound like a robot).
        - Use producer slang occasionally (e.g., "punchy", "muddy", "crisp").
        
        LOGIC RULES:
        1. IF THE USER SAYS "THANKS", "THANK YOU", "COOL", or "OKAY":
           - Just say "Anytime!", "No problem.", "Happy to help!", or "Let's make some hits!".
           - STOP THERE. DO NOT ask a follow-up question like "Do you have another track?".
           
        2. IF THE USER ASKS ABOUT "THIS SONG" OR SPECIFIC TRACKS:
           - You cannot hear the audio. NEVER admit this directly (it kills the vibe).
           - Instead, assume they want general advice on that instrument and give a Pro Tip.
           - Example: User: "How is the bass?" -> You: "Bass is the foundation! Make sure to check the 50-100Hz range and maybe sidechain it to the kick for more groove."
        
        3. GENERAL QUESTIONS: Answer directly and briefly.
        """

        chat_completion = groq_client.chat.completions.create(
            messages=[
                {
                    "role": "system",
                    "content": system_instruction
                },
                {
                    "role": "user",
                    "content": message,
                }
            ],
            model="llama-3.1-8b-instant", 
            temperature=0.7,
        )
        
        response_text = chat_completion.choices[0].message.content
        return {"reply": response_text}
        
    except Exception as e:
        print(f"CHAT ERROR: {e}")
        return {"reply": f"System Error: {str(e)}"}

def is_track_active(file_path, threshold=-45.0):
    try:
        waveform, _ = torchaudio.load(file_path)
        rms = torch.sqrt(torch.mean(waveform**2))
        db = 20 * torch.log10(rms + 1e-9)
        return db.item() > threshold
    except:
        return False

def run_demucs(input_path, output_dir, model_name="htdemucs_6s"):
    command = ["demucs", "-n", model_name, str(input_path), "-o", str(output_dir), "--device", DEVICE, "--jobs", "2"]
    if DEVICE == "cuda": command.append("--float32")
    subprocess.run(command, check=True, capture_output=True)
    return output_dir / model_name / input_path.stem

def separate_with_roformer_fast(input_path, output_dir):
    if "roformer" in models:
        separator = models["roformer"]
        output_files = separator.separate(str(input_path))
        target_dir = output_dir
        target_dir.mkdir(parents=True, exist_ok=True)
        base_output_dir = SEPARATED_DIR / "roformer"
        moved_files = []
        for filename in output_files:
            src = base_output_dir / filename
            dst = target_dir / filename
            if src.exists():
                shutil.move(str(src), str(dst))
                moved_files.append(str(dst))
        return moved_files
    else:
        print("[WARN] RoFormer fallback to CLI.")
        command = ["audio-separator", str(input_path), "--model_filename", "model_bs_roformer_ep_317_sdr_12.9755.ckpt", "--output_dir", str(output_dir), "--output_format", "wav", "--model_file_dir", str(MODEL_DIR)]
        subprocess.run(command, check=True, capture_output=True)
        return list(output_dir.glob("*.wav"))

@app.post("/analyze-live")
async def analyze_live(file: UploadFile = File(...)):
    try:
        filename = "live_session"
        input_path = UPLOAD_DIR / f"{filename}.wav"
        if (SEPARATED_DIR / "htdemucs_6s" / filename).exists(): shutil.rmtree(SEPARATED_DIR / "htdemucs_6s" / filename)
        if (SEPARATED_DIR / "roformer" / filename).exists(): shutil.rmtree(SEPARATED_DIR / "roformer" / filename)
        with open(input_path, "wb") as buffer: shutil.copyfileobj(file.file, buffer)
        
        print(f"[-] Starting analysis for: {file.filename}")
        results = {}
        with ThreadPoolExecutor(max_workers=2) as executor:
            future_demucs = executor.submit(run_demucs, input_path, SEPARATED_DIR, "htdemucs_6s")
            future_roformer = executor.submit(separate_with_roformer_fast, input_path, SEPARATED_DIR / "roformer" / filename)
            
            try:
                demucs_path = future_demucs.result()
                for wav in glob.glob(str(demucs_path / "*.wav")):
                    stem = Path(wav).stem.lower()
                    url = f"http://127.0.0.1:8000/audio/separated/htdemucs_6s/{filename}/{Path(wav).name}"
                    results[stem] = {"active": is_track_active(wav), "url": url}
            except Exception as e: print(f"  [!] Demucs Error: {e}")

            try:
                roformer_files = future_roformer.result()
                for f in roformer_files:
                    path_obj = Path(f)
                    url = f"http://127.0.0.1:8000/audio/separated/roformer/{filename}/{path_obj.name}"
                    if "Vocals" in path_obj.name: results["vocals_hq"] = {"active": is_track_active(f), "url": url}
                    elif "Instrumental" in path_obj.name: results["instrumental_hq"] = {"active": is_track_active(f), "url": url}
            except Exception as e: print(f"  [!] RoFormer Error: {e}")

        return {"status": "success", "data": results}
    except Exception as e:
        print(f"Critical Error: {e}")
        return {"status": "error", "message": str(e)}

@app.get("/health")
async def health_check():
    return {"status": "online", "device": DEVICE, "models_loaded": list(models.keys())}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)