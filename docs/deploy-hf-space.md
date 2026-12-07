# Deploy Takecut Online

Takecut supports **two online deployment options** in addition to running locally:

## Option 1: Instant Static Web Demo (GitHub Pages)
- **Live URL:** https://leechenci123-cmyk.github.io/takecut/
- Always-on, zero server cost, instant load.
- Lets visitors try the bundled English & Chinese samples—including **Clean voice ON ↔ Original**, **synced captions above the soundwave**, **Word Finder**, **Clean up** review, and **in-browser WAV + SRT/VTT/LRC/TXT export**.
- Rebuild locally anytime with:
  ```powershell
  python scripts/build_demo.py
  ```

## Option 2: Full Live App with Custom Recording & Whisper Transcription (Hugging Face Spaces Docker)
Hugging Face Spaces provides a free CPU Docker container (2 vCPU, 16 GB RAM) that runs the full Python + FFmpeg + `faster-whisper` (`small`) backend so visitors can record with their microphone or upload custom audio clips (up to 5 minutes / 64 MB per upload in the hosted Dockerfile).

### Deploy to Hugging Face Spaces (2 minutes)
1. Go to https://huggingface.co/new-space and create a new Space:
   - **Space name:** `takecut`
   - **SDK:** **Docker** → **Blank**
   - **Hardware:** `CPU basic (free)` (or any GPU tier if you want CUDA acceleration—remove `TAKECUT_DEVICE=cpu` in `Dockerfile`)
   - **Visibility:** Public
2. Push this repository to your Hugging Face Space remote:
   ```powershell
   git remote add hf https://huggingface.co/spaces/<YOUR_HF_USERNAME>/takecut
   git push hf main
   ```
3. Add the Hugging Face Space YAML frontmatter at the top of the Space's `README.md` (either in the Hugging Face web editor or on a dedicated Space branch):
   ```yaml
   ---
   title: Takecut
   emoji: 🎙️
   colorFrom: green
   colorTo: gray
   sdk: docker
   app_port: 7860
   ---
   ```
4. Hugging Face automatically builds the `Dockerfile` (pre-caching Whisper `small` + FFmpeg) and publishes your live app at:
   `https://<YOUR_HF_USERNAME>-takecut.hf.space`

### Run with Local Docker
```powershell
docker build -t takecut .
docker run -p 7860:7860 takecut
```
Then open `http://127.0.0.1:7860/`.
