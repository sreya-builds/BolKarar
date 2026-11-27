The problem - 
A worker and contractor agree verbally on wages and working days.
 Later, they may disagree about the amount, attendance, advance or payment date.

The solution-
BolKarar turns their spoken agreement into a shared, understandable,
 time-stamped digital record.
Your hackathon demo should prove three things:
1. A worker can create an agreement using their voice.
2. Both parties can understand and confirm the same terms.
3. Work and payment records can be updated and checked later.

Tech Stack -
- Frontend: React + Vite (single-screen voice & ledger UI)
- Voice & Read-Back: Browser Web Speech API (SpeechRecognition & speechSynthesis) + 
  Wispr Flow integration (when API key is provided, with local/sample fallback when not set)
- Backend: Node.js + Express (REST APIs for agreements, confirmations, workdays, advances, and payday settlement)
- Database / Storage: SQLite or local JSON file (stores time-stamped agreements, confirmations, and work/payment events)
- Containerization: Docker & docker-compose.yml (starts the app with one command and no secret keys required)
