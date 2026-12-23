# SyncDocs guide

![Editor](editor-tab-a.png)

Real-time, multi-user UML editor. Open the same diagram in two browser tabs and every
addition, move, edit, deletion, selection and cursor shows up in the other tab instantly.

**Stack:** React 19 + TypeScript + Tailwind CSS v4 + React Flow (`@xyflow/react`) on the
frontend, Node.js + Express + Socket.IO on the backend, with optional Postgres storage.

## Quick start

Requires Node.js 22.12+.

```bash
npm install      # installs root, server/ and client/ dependencies
npm run dev      # server on :3001, web app on :5173
```

Open <http://localhost:5173>.

### Save diagrams in Postgres (Neon)

Without a database, diagrams disappear when the server stops. To keep them:

1. In the [Neon console](https://console.neon.tech), open your project, click **Connect** and copy the connection string.
2. Run `npm run db:setup` and paste it. This tests the connection, creates the table and writes a `.env` file.
3. Run `npm run dev` as usual. The server log says `saving to the database`.

The connection string contains your database password. Git ignores `.env`, so it stays on your computer.

### Two-user demo

1. Open a diagram from the dashboard (three samples are seeded).
2. Click **Share** and copy the link (or the room ID), then open it in a second tab or window.
   Each tab gets its own random name and colour, so they appear as two collaborators.
3. Drag elements, connect them, rename things: the other tab updates live, with
   named cursors and coloured selection outlines.

To test from another device on your network, use the "Network" URL Vite prints.

### Production-style run (single port)

```bash
npm run build    # builds client/dist
npm start        # Express serves the app + API + sockets on http://localhost:3001
```

## Put it online (free)

The repository includes a `render.yaml`, so one Render web service runs everything.

1. Create a free Postgres database at [neon.com](https://neon.com) and copy its connection string.
2. In [Render](https://dashboard.render.com), choose **New > Blueprint**, pick this repository, and paste the
   connection string as `DATABASE_URL`.

Render's free service sleeps after 15 idle minutes, so the first visit after that takes about a
minute. Diagrams stay in the database. Never commit the connection string.

| Variable       | Purpose                                                         |
| -------------- | --------------------------------------------------------------- |
| `PORT`         | Port to listen on (default 3001; hosts set it for you)          |
| `DATABASE_URL` | Postgres connection string. Without it, data is kept in memory and accounts are off. |
| `RENDER`       | Set by Render. Makes the server trust its HTTPS proxy.          |

## Features

- **Dashboard:** the diagrams opened in this browser plus public samples, as cards with a mini preview, type filter, search, "online" count,
  create (pick a diagram type), delete, join by room ID or link.
- **Diagram types:** ER (entities with crow's-foot relationships), flowchart (start/end, process,
  decision, input/output, database), class (class, interface, enum), use case (actor, use case, resizable
  system boundary), sequence (lifelines with message slots, actor), activity (initial,
  action, decision, fork/join, final). Notes work everywhere, and the "Other diagram
  elements" section lets you mix types.
- **Editing:** drag from the left panel or click to add; double-click any name, attribute
  or method to edit inline; hover a class section for "+ attribute / + method"; the right
  panel edits names, stereotypes, attribute/method lists, relationship type, label and
  direction; Delete/Backspace removes the selection.
- **Relationships:** association, inheritance, realization, dependency, aggregation,
  composition, «include», «extend», sync message, reply and control flow, drawn with
  proper UML arrowheads. Pick the type for new lines in the left panel and drag from any
  handle (the dots) to another element.
- **Canvas:** pan (drag the background), scroll to zoom, zoom buttons, 100% reset,
  fit to screen, minimap, Shift+drag box selection.
- **Collaboration:** Socket.IO rooms keyed by project ID; live element sync, presence
  avatars, named live cursors, remote selection highlights, rename-in-place, and a full
  resync on reconnect.
- **Save / Export:** changes save automatically. **Save** confirms with the server, and
  the download icon exports the diagram as JSON.

## Project layout

```
server/src/
  index.ts      Express app, REST API, static hosting of client/dist
  realtime.ts   Socket.IO rooms, presence, cursors, element mutations
  store.ts      Working copies of diagrams, mutation helpers, delayed saving
  db.ts         Postgres storage (used when DATABASE_URL is set)
  auth.ts       Accounts, passwords and sessions
  files.ts      Which account created or opened each file
  setup-db.ts   `npm run db:setup`: tests a connection string and writes .env
  seed.ts       Sample diagrams
  types.ts
client/src/
  pages/Dashboard.tsx         Project list
  pages/AssetPage.tsx         Finds a file's type and loads its editor
  pages/Editor.tsx            Diagram canvas, local↔remote change wiring
  pages/DocPage.tsx           Frame shared by the other editors
  hooks/useYDoc.ts            Yjs sync over the same Socket.IO connection
  components/docs/            Document, spreadsheet, presentation, code and whiteboard editors
  lib/formula.ts              Spreadsheet formula engine
  hooks/useCollaboration.ts   Socket.IO room join, presence, cursors, remote events
  components/editor/          nodes, edges (+ UML markers), Palette, PropertiesPanel,
                              TopBar, ShareModal, ZoomBar, Cursors, EditableText
  lib/                        api, socket, uml catalogue, identity, router, recent diagrams
```

## How sync works

- Joining a room (`join`) returns a full snapshot plus who is online.
- Each change is sent as a small event: `node:add | node:update | node:remove`,
  `edge:add | edge:update | edge:remove`, `project:rename`. The server applies it to the
  working copy, rebroadcasts it to the rest of the room, and saves it to the database about a
  second later.
- Updates are partial patches (position, size, or a shallow `data` merge). When two people
  edit the same field, the last write wins. Drag positions are throttled to about 30 fps
  and cursors use volatile events.
- Local-only state (selection, dragging, measured size) is never sent.

### Documents, spreadsheets, presentations, code and whiteboards

These keep their content in a [Yjs](https://yjs.dev) document instead of nodes and edges, so text
typed by two people at once is merged. `join` also returns the document state, `y:update` carries
changes and `y:awareness` carries carets and selections. The server stores the document as base64
in the project's `content` field, up to about 5 MB. Spreadsheet cells, slide elements and
whiteboard shapes are each last write wins.

## REST API

| Method | Path                | Description                  |
| ------ | ------------------- | ---------------------------- |
| POST   | /api/projects       | Create `{ name, type }`      |
| GET    | /api/projects/:id   | Full project (nodes + edges) |
| DELETE | /api/projects/:id   | Delete project (not samples) |
| POST   | /api/projects/lookup | Summaries for `{ ids }`, plus the samples |
| GET    | /api/me/files       | The signed-in account's files |
| POST   | /api/auth/signup, /api/auth/signin, /api/auth/signout | Account sessions |

## Limits of this prototype

- Anyone who has a file's link or room ID can open and edit it. Only the account that created a file
  can delete it; files made without an account can be deleted by anyone who has the link.
- Files opened without an account are remembered per browser, so keep the link to open one elsewhere.
- There is no "forgot password" yet, because that needs an email service.
- Java and C/C++ code is sent to godbolt.org to run, so it should not contain private data.
- Anyone can edit the sample diagrams; they reset whenever the server restarts.
- Runs as a single server process.
- Run only one server per database. Two servers would overwrite each other's edits to the same file.
- Diagrams have no undo/redo, and conflicts in them resolve as last write wins.
