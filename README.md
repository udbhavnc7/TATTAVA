# Tattva: AI-Powered Engineering Study Workspace

**Tattva** (Tattva AI Workspace) is an intelligent, syllabus-grounded workspace engineered specifically for university engineering students preparing for rigorous semester exams (e.g., Computer Networks, Database Management Systems, Operating Systems, Data Structures).

Powered by Retrieval-Augmented Generation (RAG) and Gemini AI, Tattva transforms raw PDF textbooks, lecture slides, and university syllabi into interactive, exam-targeted study tools without hallucination or fluff.

---

## 🌟 Key Features & Modules

### 📚 1. RAG Notes Engine
- **Syllabus & PDF Vector Ingestion**: Upload course PDFs, lecture slides, or textbook chapters.
- **Exam-Tiered Notes**: Generate study notes tailored precisely to university question marking schemes:
  - **2-Mark**: Concise, core definitions with formula highlights.
  - **6-Mark**: Comparative analysis, bulleted steps, and mid-depth explanations.
  - **10-Mark**: Comprehensive essays with formal proofs, algorithms, and complete mathematical derivations.
- **LaTeX Math Rendering**: Native support for inline and block LaTeX equations using KaTeX.
- **Factual Grounding**: Every note explicitly references the textbook source file and page numbers with confidence badges.

### 📊 2. Dynamic Mermaid Diagrams
- Automatically converts complex technical concepts (e.g., Dijkstra's algorithm, 3NF vs BCNF normalization trees, bit-stuffing protocols) into clean, interactive **Mermaid.js** flowcharts and sequence diagrams.

### 📐 3. Formula & Equation Extractor
- Automatically scans indexed documents and compiles a clean, dedicated **Formula Sheet**.
- Displays mathematical equations, variable definitions, and textbook page citations in an easily scannable, copyable table layout.

### 🃏 4. Active Recall Flashcards
- Generates exam-focused flip cards directly grounded in your course materials.
- Includes confidence tracking and source citations on card backs for efficient active recall.

### 💬 5. Socratic Doubt Solver
- Context-aware AI study assistant that answers specific student doubts using uploaded course documents.
- Employs a **Socratic approach**: Provides structured conceptual breakdowns followed by reflective check-in questions to reinforce understanding.

### 📑 6. Previous Year Questions (PYQ) Manager
- Organize past semester question papers by module, mark weightage (2, 6, 10 marks), and repetition frequency.
- Generate model answers with step-by-step solutions verified against syllabus notes.

### 🎯 7. Syllabus Coverage Tracker
- Visual progress dashboard to monitor syllabus completion across modules and subjects.
- Track confidence metrics and exam readiness scores.

### ⚡ 8. Trying the app without a Gemini key
You can try the Doubt Solver and diagram generator without setting `GEMINI_API_KEY`. The solver returns a simulated answer and the diagram generator returns a sample flowchart. These examples demonstrate the interface and do not reflect the content of your documents.

---

## 🚀 Getting Started

### Prerequisites
Use Node.js 24 and npm for the steps below.

### Installation

```bash
git clone https://github.com/udbhavnc7/TATTAVA.git
cd TATTAVA
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) unless you set a different `PORT`.

For live Gemini responses, set `GEMINI_API_KEY` in a local `.env` file in the project root and restart the development server. Keep this file out of version control.

### Check and build

Run these commands from the project root:

- `npm run lint` checks TypeScript types without emitting files (`tsc --noEmit`).
- `npm run build` builds the Vite client and bundles the server into `dist/server.js`.

---

### Testing mock paper assembly

Run `npx tsx --test src/server/mockPaper.test.ts` after installing dependencies.
The tests use in-memory questions and require no API key or database.

## 🛠️ Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, Lucide Icons, Framer Motion
- **Math Rendering**: KaTeX (`katex`)
- **Diagrams**: Mermaid (`mermaid`)
- **Markdown Rendering**: React Markdown with math plugins (`react-markdown`, `remark-math`, `rehype-katex`)
- **Backend**: Node.js, Express, ESBuild / TSX
- **AI Integration**: `@google/genai` (Google Gemini SDK) with custom RAG vector similarity and chunking pipeline

---

## 📂 Project Structure

```
├── src/
│   ├── components/
│   │   ├── WorkspaceHub.tsx      # Main layout & module navigator
│   │   ├── NotesEngine.tsx       # RAG Notes generation & document viewer
│   │   ├── FormulaSheet.tsx      # LaTeX Formula sheet extractor
│   │   ├── FlashcardsReview.tsx  # Active recall flashcards module
│   │   ├── DoubtSolver.tsx       # Socratic AI tutor chat
│   │   ├── PYQManager.tsx        # Past year questions manager
│   │   └── CoverageTracker.tsx   # Syllabus progress & confidence dashboard
│   ├── server/
│   │   ├── db.ts                 # Database & vector index store
│   │   └── gemini.ts             # Gemini AI API handlers & offline fallbacks
│   ├── App.tsx                   # Main React entry component
│   └── main.tsx                  # React DOM root
├── server.ts                     # Express server & Vite integration
├── package.json
└── vite.config.ts
```

---

## 📜 License

This project is open-source and available under the [MIT License](LICENSE).
