<div align="center">
  <img src="public/logo.png" alt="Spotlight Logo" width="120" style="border-radius: 20px; box-shadow: 0 10px 30px rgba(79,70,229,0.3); margin-bottom: 20px;"/>
  
  # Spotlight: Civic Intelligence 🔦

  **Transforming passive residents into accountable Community Heroes through Agentic AI.**
  
  <i>A Vibe2Ship Hackathon 2026 Project • Problem Statement: Community Hero</i>

  <br />

  <a href="https://spotlight-vibe2ship-4feb1.web.app" target="_blank">
    <img src="https://img.shields.io/badge/Live_Demo-View_Project-4F46E5?style=for-the-badge&logo=firebase&logoColor=white" alt="Live Demo" />
  </a>
  <img src="https://img.shields.io/badge/Google_Gemini-Powered-FF6D00?style=for-the-badge&logo=google&logoColor=white" alt="Gemini Powered" />
  <img src="https://img.shields.io/badge/Firebase-Backend-FFCA28?style=for-the-badge&logo=firebase&logoColor=black" alt="Firebase Backend" />
  <img src="https://img.shields.io/badge/React_19-Frontend-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React 19" />
</div>

<br />

## 🌟 The Vision

> "Municipalities don't lack resources; they lack actionable, triaged data."

Traditional civic reporting is broken. Citizens report the same pothole 50 different times with unusable photos and vague descriptions, creating a massive administrative bottleneck for city officials who have to manually sort through the noise. 

**Spotlight** fixes this. By heavily integrating **Google Gemini 2.5 Flash**, Spotlight acts as an autonomous, hyperlocal problem-solving platform. It automatically extracts frames from user videos/photos, analyzes the imagery to detect if it's a valid civic issue, and intelligently prevents duplicate reports using spatial AI clustering. 

---

## 🧠 Agentic Depth (The 4 Pillars of AI)
Spotlight is not a standard CRUD application with an LLM chat widget bolted on. Gemini is the autonomous "brain" operating across four mission-critical workflows:

| Feature | How Gemini Powers It |
| :--- | :--- |
| 📸 **Multimodal Triage** | Gemini Vision instantly verifies civic validity from photos/video frames, auto-generates descriptions, and assigns precise Categories & Severities. |
| 🛡️ **Spatial Anti-Spam** | Gemini cross-references new uploads against all active issues within a 500m radius to aggressively block exact-location duplicate spam. |
| 📊 **AI Urban Planner** | Feeds live regional civic data into Gemini to dynamically synthesize **Predictive Impact Analysis PDFs** for proactive city planning. |
| 💬 **Neighborhood AI** | A context-aware chatbot that merges the user's real-time GPS with the live database to answer questions about nearby infrastructure. |

---

## ✨ Deep-Dive Features

### 1. AI-Powered Multimodal Issue Triage
Instead of forcing users to fill out long, tedious forms, users simply upload an image or video. 
- **Video Frame Extraction:** If a user uploads a video, Spotlight extracts still frames directly in the browser using HTML5 Canvas.
- **Gemini Validation:** The image is sent to Gemini 2.5 Flash, which acts as a bouncer. If a user uploads a selfie, Gemini rejects the report. If they upload a pothole, Gemini accepts it.
- **Auto-Categorization:** Gemini automatically assigns a Category (Roadway, Sanitation, Utilities, Safety, Public Facilities, Environment).
- **Severity Assessment:** Gemini evaluates the visual hazard to assign a severity score (Low, Medium, High).

### 2. Intelligent Spatial Duplicate Detection
One of the biggest issues in civic tech is spam. 
- **Radius Fetching:** When a user attempts to submit a report, Spotlight fetches all active issues within a strict 500-meter radius using the Haversine formula.
- **Contextual Comparison:** Spotlight bundles the new image and sends it to Gemini alongside descriptions of the nearby issues. Gemini analyzes the visual signature and location data to determine if the new issue is a duplicate. 
- **Spam Prevention:** If a duplicate is detected, the submission is blocked, and the user is redirected to simply "Upvote" the existing issue instead.

### 3. Predictive AI Urban Planner (Insights Dashboard)
Spotlight isn't just for reporting; it's a tool for city administrators.
- **Macro-Analysis:** The Insights Dashboard visualizes city-wide data metrics (Total Issues, Resolution Rates, Top Categories).
- **Predictive Reports:** Clicking "Generate AI Report" feeds the entire JSON payload of city issues into Gemini. Gemini synthesizes a highly structured HTML report predicting future infrastructure bottlenecks and recommending proactive maintenance.
- **Native PDF Export:** The HTML is instantly converted to a structured, downloadable PDF using native browser rendering APIs.

### 4. Interactive Geo-Spatial Mapping
- Powered by `react-leaflet`, Spotlight plots all active issues dynamically on an interactive map.
- Markers are color-coded based on the AI-assigned severity (Red for High, Yellow for Medium, Green for Low).
- The map automatically centers on the user's current GPS location.

### 5. Gamification & Community Verification
To incentivize civic participation, Spotlight turns reporting into a game.
- **Points System:** Users earn XP for interacting with the platform (e.g., +10 points for reporting a valid issue, +2 points for verifying an existing one).
- **Dynamic Leaderboard:** A real-time leaderboard ranks the top citizens in the city.
- **Prestige Badges:** Based on XP and activity, users unlock dynamic titles (e.g., "Rising Star", "Top Reporter", "Civic Legend").
- **Crowdsourced Validation:** Citizens can view active issues and click "Verify". Once an issue reaches a certain threshold of community upvotes, its status progresses, ensuring that the most critical problems bubble to the top of the queue.

### 6. The Neighborhood AI Assistant
- A floating chat interface available on every screen.
- Spotlight injects the user's real-time GPS location and the current state of local issues into the System Prompt.
- Users can ask natural language questions like: *"Are there any broken streetlights near me?"* or *"What's the status of the pothole on Main Street?"* and the AI will respond conversationally using live database context.

---

## 🏗️ System Architecture

```mermaid
graph TD
    A[Citizen / User] -->|Uploads Image/Video| B[React 19 Frontend]
    B -->|Compresses Image| C[Gemini 2.5 Flash API]
    C -->|Validates & Categorizes| D[Firestore Database]
    C -->|Cross-references 500m Radius| D
    B -->|Real-time Upvotes| D
    D -->|Live Sync| E[Leaderboard & Dashboards]
    D -->|Aggregated Data| C
    C -->|Generates PDF| F[City Planner / Admin]
```

---

## 🛡️ Security, Stability, & UX Polish
We engineered Spotlight to look and perform like an enterprise-grade product, not a weekend prototype:
* **Cinematic UX:** Built with **TailwindCSS v4 (OKLCH)** and **Framer Motion**, featuring a premium animated Splash Screen and ultra-fluid micro-interactions. Fully responsive Dark Mode native design.
* **Unbreakable Edge-Cases:** Fully wrapped in React Error Boundaries to gracefully catch API quota limits without crashing. Includes smart IP-based location fallbacks if users deny GPS permissions. Aggressive client-side image compression prevents Firestore payload crashes.
* **Locked-Down DB:** Firebase security rules are strictly written to enforce ownership. Users can only edit their own profiles, and only authors can delete their issues, preventing mass-deletion or unauthorized edits.

---

## 🚀 Installation & Local Setup

Want to run Spotlight on your local machine? It takes less than 2 minutes!

### 1. Clone & Install
```bash
git clone https://github.com/ManojSingh3003/Spotlight.git
cd Spotlight
npm install
```

### 2. Configure Environment Variables
Create a `.env.local` file in the root directory and paste your Firebase and Gemini credentials:
```env
VITE_FIREBASE_API_KEY="your-api-key"
VITE_FIREBASE_AUTH_DOMAIN="your-auth-domain"
VITE_FIREBASE_PROJECT_ID="your-project-id"
VITE_FIREBASE_STORAGE_BUCKET="your-storage-bucket"
VITE_FIREBASE_MESSAGING_SENDER_ID="your-sender-id"
VITE_FIREBASE_APP_ID="your-app-id"

VITE_GEMINI_API_KEY="your-gemini-api-key"
```

### 3. Launch Development Server
```bash
npm run dev
```
Navigate to `http://localhost:5173` to experience Spotlight!
