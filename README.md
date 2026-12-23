# SyncDocs

### One Workspace. Multiple Ways to Create.

**SyncDocs** is a real-time collaborative workspace that brings document creation, diagramming, software modelling and brainstorming into one platform.

It enables teams to create, edit and manage documents, flowcharts, UML diagrams and whiteboards while collaborating in real time. Completed work can also be shared securely with clients through read-only access.

## Available Now

![UML editor](docs/editor-tab-a.png)

Every file type below is edited in real time, and opens from one workspace page.

| Type | What it does |
|---|---|
| Document | Rich text, checklists, tables, links; downloads as HTML |
| Spreadsheet | Formulas, number formats, CSV import and export |
| Presentation | Slides with text and shapes, full-screen presenting, print to PDF |
| Code Editor | Syntax highlighting for 10 languages (it does not run code) |
| Diagrams | UML (class, use case, sequence, activity), ER diagrams and flowcharts |
| Whiteboard | Pen, shapes, arrows, text and sticky notes; downloads as SVG |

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
- **Client Sharing:** Secure read-only access to completed work.
- **Version History:** Track and restore previous versions.

## Technology Stack

| Component | Technologies |
|---|---|
| Frontend | React, TypeScript, Tailwind CSS |
| Document Editor | Tiptap |
| Diagram Editor | React Flow |
| Collaboration | Yjs, Hocuspocus, WebSockets |
| Backend | Node.js, Express.js |
| Database | PostgreSQL, Prisma |
| Authentication | JWT |
| Deployment | Vercel, Render |

## Access Control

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

**Currently in Planning and Initial Development.**

Features will be implemented and documented progressively.

---

### SyncDocs — Create, Visualize, Collaborate and Share.

**One platform. Every idea.**