# Syncopation AI 

**Syncopation** is an open-source Chrome Extension that analyzes audio from any browser tab in real-time. It uses advanced AI models (Demucs & RoFormer) running locally on your Linux machine to separate instruments (Drums, Bass, Vocals, etc.) and includes an AI Chatbot for music production advice.
<img width="450" height="597" alt="Screenshot from 2025-11-22 21-56-23" src="https://github.com/user-attachments/assets/3fd12fb6-43ab-4428-a76a-fac2fd5cc124" />
<img width="450" height="597" alt="Screenshot from 2025-11-22 21-56-34" src="https://github.com/user-attachments/assets/99efb5d7-b187-4bde-8f3b-4ca51cf8f889" />
<img width="450" height="597" alt="Screenshot from 2025-11-22 21-56-48" src="https://github.com/user-attachments/assets/6b0f7688-267f-4e3c-8654-a0ccc9faa8ab" />
<img width="450" height="597" alt="Screenshot from 2025-11-22 22-43-11" src="https://github.com/user-attachments/assets/92e0f083-f6a3-471b-91bc-066784b935e0" />
<img width="450" height="597" alt="Screenshot from 2025-11-22 22-43-21" src="https://github.com/user-attachments/assets/cf95e34e-280d-4b26-82c3-bd9967db978c" />

## Features
* **Real-time Tab Recording:** Captures high-quality audio directly from the browser.
* **Stem Separation:** Splits audio into Vocals, Drums, Bass, Guitar, Piano, and more.
* **AI Chat:** Ask technical questions about specific instruments in the track.
* **Interactive UI:** Solo specific stems and visualize the active instruments.

---

## Prerequisites (Linux)

Before starting, ensure you have the following installed on your Linux system (Tested on Ubuntu/Debian):

1.  **Python 3.10+**:
    ```bash
    sudo apt update
    sudo apt install python3 python3-venv python3-pip
    ```
2.  **FFmpeg** (Required for audio processing):
    ```bash
    sudo apt install ffmpeg
    ```
3.  **Google Chrome** browser.
4.  **Groq API Key** (Optional, for Chat features):
    * Get a free key at [console.groq.com](https://console.groq.com).

---

## Installation Guide

### 1. Backend Setup (Local Server)

The backend handles the heavy AI processing. It requires a GPU (NVIDIA) for fast performance, but will run on CPU (slower).

1.  **Navigate to the backend folder:**
    ```bash
    cd backend
    ```

2.  **Create and activate a virtual environment:**
    ```bash
    python3 -m venv venv
    source venv/bin/activate
    ```

3.  **Install dependencies:**
    ```bash
    pip install -r requirements.txt
    ```

4.  **Configure API Key:**
    * Rename the example file:
        ```bash
        mv .env.example .env
        ```
    * Open `.env` with a text editor (like `nano`) and paste your Groq API Key:
        ```text
        GROQ_API_KEY=gsk_your_actual_key_here
        ```

5.  **Download AI Models (One-time setup):**
    This script downloads the Demucs and RoFormer models (~2GB).
    ```bash
    python3 download_models.py
    ```

6.  **Start the Server:**
    ```bash
    python3 server.py
    ```
    *Keep this terminal window open. You should see: "Uvicorn running on http://127.0.0.1:8000"*

### 2. Extension Setup (Frontend)

1.  Open Google Chrome and navigate to `chrome://extensions`.
2.  Enable **Developer mode** (toggle switch in the top right corner).
3.  Click the **Load unpacked** button.
4.  Select the `extension` folder from this project directory.
5.  The **Syncopation** icon will appear in your browser toolbar.

---

## How to Use

1.  Open a tab playing music (e.g., YouTube, Spotify, SoundCloud).
2.  Click the **Syncopation icon**.
3.  Click **START RECORDING**.
4.  Wait approx. 15 seconds for recording and AI processing.
5.  **Result:**
    * **Play Stems:** Click on "Drums", "Bass", etc., to hear that instrument isolated.
    * **Ask AI:** Click the **"?"** button next to an instrument to ask specific production questions about it.

---

## Future Roadmap & Known Limitations

This project is currently in **developments and open to contributions**. Here are the planned improvements:

### 1. Cloud Server Deployment
Currently, the backend (`server.py`) runs on `localhost`. This means the user must have a powerful computer and Python installed.

### 2. Expanded Instrument Detection
The current model (`htdemucs_6s` and `RoFormer`) is excellent for standard rock/pop stems (Drums, Bass, Vocals, Guitar, Piano).
* **Goal:** Integrate larger models to detect distinct orchestral instruments (Violin, Cello, Brass sections) and more specific percussion.

### 3. Expanded Instrument Detection
Chat system prompt must be adjusted.

---

## 📄 License
Open Source. Use responsibly and respect copyright laws when analyzing audio.
