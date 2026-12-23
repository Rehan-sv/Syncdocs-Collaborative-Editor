# SyncDocs

### One Workspace. Multiple Ways to Create.

**SyncDocs** is a real-time collaborative workspace that brings document creation, diagramming, software modelling and brainstorming into one platform.

It enables teams to create, edit and manage documents, flowcharts, UML diagrams and whiteboards while collaborating in real time. Read-only sharing with clients is planned.

## Available Now

![UML editor](docs/editor-tab-a.png)

Every file type below is edited in real time with live cursors, and opens from one workspace page.

| Type | What it does |
|---|---|
| Document | Rich text, checklists, tables, links; downloads as HTML |
| Spreadsheet | Formulas, number formats, CSV import and export |
| Presentation | Slides with text, shapes, arrows and pictures, layouts, themes, transitions, speaker notes with a presenter view, full-screen presenting, PowerPoint download, print to PDF |
| Code Editor | Syntax highlighting for 10 languages, with a Run button. JavaScript, TypeScript, Python and SQL run in a sandbox in the browser. Java and C/C++ are sent to Compiler Explorer (godbolt.org). HTML, CSS and Markdown get a preview, JSON is checked |
| Diagrams | UML (class, use case, sequence, activity), ER diagrams and flowcharts |
| Whiteboard | Pen, shapes, arrows, text and sticky notes; downloads as SVG |

You can use it without an account. Signing up adds:

- **Your works:** the files you created and the files you opened from others, on any device.
- **Ownership:** only you can delete the files you created.
- **Account settings:** name, colour and password.

When you leave a file you changed, SyncDocs asks whether to keep your changes. Anyone with a file's link can open and edit it.

```bash
npm install
npm run dev      # then open http://localhost:5173
```

See the [guide](docs/uml-editor.md) for the diagram editor's features, how it works and how to put it online.

## Core Concept

**Workspace → Projects → Assets**

- **Workspace:** Shared environment for a team.
- **Projects:** Collections of related work.
- **Assets:** Documents, flowcharts, UML diagrams and whiteboards.

## Key Features

- **Document Editor:** Rich-text editing with real-time collaboration.
- **Flowchart Builder:** Interactive drag-and-drop flowchart creation.
- **UML Editor:** Visual modelling with class, use-case, sequence and activity diagrams.
- **Collaborative Whiteboard:** Drawing, mind maps and brainstorming.
- **Workspace Management:** Organize projects and assets in one place.
- **Real-Time Collaboration:** Live editing, cursors and synchronization.
- **Client Sharing (planned):** Secure read-only access to completed work.
- **Version History (planned):** Track and restore previous versions.

## Technology Stack

| Component | Technologies |
|---|---|
| Frontend | React, TypeScript, Tailwind CSS, Vite |
| Document Editor | Tiptap |
| Code Editor | CodeMirror, Pyodide, sql.js, Compiler Explorer |
| Diagram Editor | React Flow |
| Collaboration | Socket.IO, Yjs |
| Backend | Node.js, Express.js |
| Database | PostgreSQL (Neon) |
| Authentication | Email and password, with secure session cookies |
| Deployment | Render |

## Access Control (Planned)

| Role | Permissions |
|---|---|
| OWNER | Create, edit, manage and share content |
| VIEWER | View shared content without editing |

## Team

Developed by a team of three members:

- **Member 1:** Frontend Development
- **Member 2:** Backend Development and Database
- **Member 3:** Diagram Editors and Real-Time Collaboration

## Development Roadmap

1. Project setup and database design.
2. Authentication and workspace management.
3. Document editor development.
4. Flowchart and UML editor development.
5. Real-time collaboration.
6. Client sharing and version history.
7. Whiteboard, testing and deployment.

## Future Enhancements

- AI-assisted document generation.
- Natural-language-to-diagram generation.
- AI-powered UML modelling.
- Automatic diagram explanations.
- Advanced export and integrations.

## Development Status

**Working prototype, in active development.**

The features under "Available Now" work today. Items marked as planned are still to be built.

---

### SyncDocs — Create, Visualize, Collaborate and Share.

**One platform. Every idea.**