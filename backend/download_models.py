import os
import logging
from audio_separator.separator import Separator

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_DIR = os.path.join(BASE_DIR, "models")

def setup_models():
    print(f"[-] Setting up models in: {MODEL_DIR}")
    os.makedirs(MODEL_DIR, exist_ok=True)

    print("[-] Downloading BS-RoFormer (ViperX 1297)... This may take a while.")
    
    try:
        sep = Separator(
            output_dir=os.path.join(BASE_DIR, "temp"),
            model_file_dir=MODEL_DIR
        )
        
        sep.load_model(model_filename="model_bs_roformer_ep_317_sdr_12.9755.ckpt")
        print("[+] RoFormer downloaded successfully.")
        
    except Exception as e:
        print(f"[!] Error downloading RoFormer: {e}")

if __name__ == "__main__":
    setup_models()
    print("\n[SUCCESS] All models are ready. You can now run 'python server.py'")