# برّة السالفة (Barra El-Salfa)

An Arabic-first, real-time multiplayer social deduction party game. Players join a shared room, receive secret roles, ask each other questions, and try to identify the one person who does not know the secret word.

**برّة السالفة** is a casual group game built for friends. Most players receive the same secret word, while one randomly selected player is kept out of the loop. Through timed questions, discussion, and voting, the group tries to uncover who is pretending to know the topic.

> The interface is currently in Arabic and uses Iraqi colloquial expressions.

## Game features

- **Create or join a room:** A host creates a room and shares its short room code with friends.
- **3–10 players:** At least three players are required to start a game, and a room supports up to ten.
- **Secret roles and words:** The game randomly selects one player as the outsider. Other players receive the secret word from the selected category.
- **Word categories:** The word bank is stored in `src/data/words.json` and can be extended.
- **Timed rounds:** The host can choose a preset duration (1, 2, 3, or 5 minutes) or enter a custom duration.
- **Turn-based questions:** During the discussion phase, players take turns asking another player a question and replying.
- **Live room chat:** Room messages are synchronized in real time through Firebase Realtime Database.
- **Voting and tie handling:** Players vote for the person they suspect. A tie leads to another discussion and voting round.
- **The outsider's final guess:** When the outsider is identified—or the vote remains tied—the outsider gets a multiple-choice chance to guess the secret word.
- **Game feedback:** The interface includes player avatars, a timer, sound and vibration feedback, and result animations.
- **Arabic right-to-left interface:** Designed with a mobile-first layout for playing together on phones or desktop browsers.

## How to play

1. Open the game and enter a player name.
2. One player creates a room and chooses the round timer.
3. Other players join using the room code. The host can start when at least three players have joined.
4. The host selects a word category and starts the game.
5. Each player privately checks their role. Most players see the secret word; the outsider sees that they are **برّة السالفة** but does not see the word.
6. During the timed discussion, players ask and answer questions in turn. Avoid saying the secret word directly.
7. When the discussion timer ends, everyone votes for the player they suspect.
8. If the outsider is identified, or the vote is still tied after the extra round, the outsider gets one last chance to guess the secret word. The result screen announces the outcome and updates player scores.

## Tech stack

- [Next.js](https://nextjs.org/) 14 (App Router)
- [React](https://react.dev/) 18
- [TypeScript](https://www.typescriptlang.org/)
- [Tailwind CSS](https://tailwindcss.com/) 3
- [Firebase Realtime Database](https://firebase.google.com/docs/database) for room state and live chat
- [Lucide React](https://lucide.dev/) for icons
- [canvas-confetti](https://www.npmjs.com/package/canvas-confetti) for celebration effects

## Run locally

### Requirements

- Node.js 18.17 or newer
- npm
- A Firebase project with Realtime Database enabled

### 1. Clone the repository

```bash
git clone --branch main1 --single-branch https://github.com/mohammedcsip1-afk/bra_alsalf.git
cd bra_alsalf
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure Firebase

The Firebase client configuration is currently defined in:

```text
src/lib/firebase.ts
```

Create your own Firebase project, register a web app, enable Realtime Database, and update the `firebaseConfig` object in that file with your project's client configuration. Make sure the database URL matches the Realtime Database instance you created.

**Security note:** Do not use unrestricted public read/write database rules in production. The current project uses the Firebase client SDK and does not implement Firebase Authentication, so review the database access model and add appropriate authentication and server-side/database-rule validation before deploying a public instance. Never commit Firebase Admin SDK credentials or service-account private keys.

### 4. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts the local Next.js development server. |
| `npm run build` | Builds the application for production. |
| `npm run start` | Starts the production server after a successful build. |
| `npm run lint` | Runs the Next.js lint command. |

## Project structure

```text
bra_alsalf/
├── public/                  # Static assets
├── src/
│   ├── app/
│   │   ├── globals.css      # Global styles and game UI styles
│   │   ├── layout.tsx       # Arabic RTL root layout and page metadata
│   │   └── page.tsx         # Main application and room/game routing
│   ├── components/
│   │   ├── Chat.tsx         # Live room chat and turn-based Q&A
│   │   ├── GameView.tsx     # Discussion, voting, and result phases
│   │   ├── HomeScreen.tsx   # Player name, room creation, and joining
│   │   └── LobbyScreen.tsx  # Waiting room, player list, and host controls
│   ├── data/
│   │   └── words.json       # Word bank grouped by category
│   └── lib/
│       └── firebase.ts      # Firebase setup and multiplayer game logic
├── package.json
└── README.md
```

## Extending the word bank

Add new Arabic words to the relevant category arrays in `src/data/words.json`. You can also add a new category by creating another key with an array of words. The lobby reads the available category names from this file.

## Contributing

Contributions and suggestions are welcome. To propose a change:

1. Fork the repository.
2. Create a branch for your change.
3. Make and test your changes locally.
4. Open a pull request describing the change and its purpose.

For substantial changes, consider opening an issue first so the proposed direction can be discussed.

## License

No `LICENSE` file is currently included in this repository. Until a license is added, the project does not grant the usual open-source permissions to reuse, modify, or redistribute the code. Add a license that matches your intentions before presenting the project as open source or accepting external contributions.

---

Made with care by [mohammedcsip1-afk](https://github.com/mohammedcsip1-afk).
