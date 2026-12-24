# SyncDocs

**A collaborative workspace where a whole team can work on UML diagrams, flowcharts and ER diagrams together, live.**

Open a diagram, share its link, and everyone edits the same canvas at the same time. You see each teammate's cursor, what they have selected, and every change as they make it. Documents, spreadsheets, presentations, code and whiteboards work the same way, so the whole project stays in one place.

![Maya and Leo editing a class diagram together while Sam watches](docs/demo.gif)

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/Rehan-sv/Syncdocs-Collaborative-Editor)

## Diagrams your team draws together

| Diagram | What you can draw |
|---|---|
| **Class** | Classes, interfaces and enums, with inheritance, realization, association, aggregation, composition and dependency |
| **Use case** | Actors, use cases and system boundaries, with «include» and «extend» |
| **Sequence** | Lifelines and actors, with messages and replies in order |
| **Activity** | Actions, decisions, and parallel flows with fork and join |
| **Flowchart** | Start and end, processes, decisions, input and output, databases |
| **ER** | Tables with keys, and one-to-one, one-to-many and many-to-many relationships |

| Flowchart | Use case |
|---|---|
| ![Order flowchart](docs/flowchart.png) | ![Online store use cases](docs/usecase.png) |
| **ER diagram** | **Sequence** |
| ![Shop database](docs/er.png) | ![Checkout sequence](docs/sequence.png) |

**Made for working as a team**

- **Live cursors and selections:** see who is here and what each person is working on.
- **Instant changes:** adding, moving, connecting, renaming and deleting show up for everyone.
- **Join with a link:** share a link or a room ID. No account is needed.
- **Quick to draw:** drag shapes from the side panel, pull a line between two of them, and double-click any text to edit it.
- **Mix diagram types:** use any shape in any diagram, and add notes anywhere.

## Everything else in the workspace

![The SyncDocs home page](docs/home.png)

| Type | What it does |
|---|---|
| **Document** | Rich text, checklists, tables and links. Downloads as HTML |
| **Spreadsheet** | Formulas, number formats, CSV import and export |
| **Presentation** | Text, shapes, arrows and pictures, with layouts, themes and transitions. Speaker notes with a presenter view, full-screen presenting, PowerPoint download, print to PDF |
| **Code editor** | Highlighting for 10 languages and a Run button. JavaScript, TypeScript, Python and SQL run in the browser. Java and C/C++ are sent to Compiler Explorer (godbolt.org). HTML, CSS and Markdown get a preview, and JSON is checked |
| **Whiteboard** | Pen, shapes, arrows, text and sticky notes. Downloads as SVG |

**With an account** you also get:

- **Your works:** the files you made and the files you opened from others, on any device.
- **Ownership:** only you can delete the files you made while signed in.
- **Settings:** your name, colour and password.

**Light and dark mode**

![A class diagram in dark mode](docs/dark.png)

Anyone who has a file's link can open and edit it, so share links only with people you trust.

## Run it on your computer

You need Node.js 22.12 or newer.

```bash
npm install
npm run dev      # then open http://localhost:5173
```

Files are kept in memory until you connect a database. To save files and turn on accounts, create a free [Neon](https://neon.com) Postgres database, then run:

```bash
npm run db:setup
```

## Put it online

SyncDocs needs a running server for live editing, so static hosts such as GitHub Pages cannot run it. The included `render.yaml` sets it up on [Render](https://render.com): click **Deploy to Render** above and paste your database connection string as `DATABASE_URL`.

The [guide](docs/uml-editor.md) covers hosting, the diagram editor and how it all works.

## Built with

| Part | Technologies |
|---|---|
| Frontend | React, TypeScript, Tailwind CSS, Vite |
| Diagrams | React Flow |
| Documents and code | Tiptap, CodeMirror, Pyodide, sql.js |
| Live collaboration | Socket.IO, Yjs |
| Server | Node.js, Express |
| Database | PostgreSQL (Neon) |
| Accounts | Email and password, with secure session cookies |

## Planned

- Read-only sharing, with owner and viewer roles
- Version history
- Projects that group related files
- Diagrams generated from a written description

SyncDocs is a working prototype in active development, built by a team of three.
