import type { DiagramEdge, DiagramNode, DiagramType } from './types.js';

interface Seed { id: string; name: string; type: DiagramType; nodes: DiagramNode[]; edges: DiagramEdge[]; ageMinutes: number }

const e = (id: string, source: string, target: string, rel: string, extra: Partial<DiagramEdge> = {}, label = ''): DiagramEdge => ({
  id, source, target, type: 'uml', sourceHandle: extra.sourceHandle ?? null, targetHandle: extra.targetHandle ?? null, data: { rel, label },
});

export function seedProjects(): Seed[] {
  return [
    {
      id: 'sample-library',
      name: 'Library Management System',
      type: 'class',
      ageMinutes: 12,
      nodes: [
        { id: 'c1', type: 'class', position: { x: 80, y: 60 }, data: { label: 'User', stereotype: 'abstract', attributes: ['- id: UUID', '- name: String', '- email: String'], methods: ['+ login(): boolean', '+ logout(): void'] } },
        { id: 'c2', type: 'class', position: { x: -120, y: 360 }, data: { label: 'Member', attributes: ['- memberSince: Date', '- maxLoans: int'], methods: ['+ borrow(b: Book): Loan', '+ returnBook(l: Loan): void'] } },
        { id: 'c3', type: 'class', position: { x: 280, y: 360 }, data: { label: 'Librarian', attributes: ['- employeeId: String'], methods: ['+ addBook(b: Book): void', '+ removeBook(id: UUID): void'] } },
        { id: 'c4', type: 'class', position: { x: 520, y: 60 }, data: { label: 'Book', attributes: ['- isbn: String', '- title: String', '- author: String'], methods: ['+ isAvailable(): boolean'] } },
        { id: 'c5', type: 'class', position: { x: 620, y: 360 }, data: { label: 'Loan', attributes: ['- dueDate: Date', '- returned: boolean'], methods: ['+ isOverdue(): boolean'] } },
        { id: 'c6', type: 'interface', position: { x: 900, y: 80 }, data: { label: 'Searchable', stereotype: 'interface', attributes: [], methods: ['+ search(q: String): List'] } },
      ],
      edges: [
        e('e1', 'c2', 'c1', 'inheritance', { sourceHandle: 'top', targetHandle: 'bottom' }),
        e('e2', 'c3', 'c1', 'inheritance', { sourceHandle: 'top', targetHandle: 'bottom' }),
        e('e3', 'c2', 'c5', 'association', { sourceHandle: 'right', targetHandle: 'left' }),
        e('e4', 'c5', 'c4', 'aggregation', { sourceHandle: 'top', targetHandle: 'bottom' }),
        e('e5', 'c4', 'c6', 'realization', { sourceHandle: 'right', targetHandle: 'left' }),
      ],
    },
    {
      id: 'sample-checkout',
      name: 'Online Checkout – Use Cases',
      type: 'usecase',
      ageMinutes: 95,
      nodes: [
        { id: 'b1', type: 'boundary', position: { x: 200, y: 20 }, width: 420, height: 440, zIndex: -1, data: { label: 'Checkout System' } },
        { id: 'a1', type: 'actor', position: { x: 20, y: 160 }, data: { label: 'Customer' } },
        { id: 'a2', type: 'actor', position: { x: 740, y: 260 }, data: { label: 'Payment Gateway' } },
        { id: 'u1', type: 'usecase', position: { x: 300, y: 80 }, data: { label: 'Browse Products' } },
        { id: 'u2', type: 'usecase', position: { x: 300, y: 200 }, data: { label: 'Place Order' } },
        { id: 'u3', type: 'usecase', position: { x: 300, y: 330 }, data: { label: 'Make Payment' } },
      ],
      edges: [
        e('e1', 'a1', 'u1', 'association', { sourceHandle: 'right', targetHandle: 'left' }),
        e('e2', 'a1', 'u2', 'association', { sourceHandle: 'right', targetHandle: 'left' }),
        e('e3', 'u2', 'u3', 'include', { sourceHandle: 'bottom', targetHandle: 'top' }),
        e('e4', 'a2', 'u3', 'association', { sourceHandle: 'left', targetHandle: 'right' }),
      ],
    },
    {
      id: 'sample-login',
      name: 'User Login Flow',
      type: 'activity',
      ageMinutes: 60 * 26,
      nodes: [
        { id: 's', type: 'start', position: { x: 185, y: 0 }, data: { label: '' } },
        { id: 'a1', type: 'action', position: { x: 120, y: 80 }, data: { label: 'Enter credentials' } },
        { id: 'd1', type: 'decision', position: { x: 160, y: 190 }, data: { label: 'Valid?' } },
        { id: 'a2', type: 'action', position: { x: 360, y: 200 }, data: { label: 'Show error' } },
        { id: 'a3', type: 'action', position: { x: 120, y: 330 }, data: { label: 'Open dashboard' } },
        { id: 'f', type: 'end', position: { x: 183, y: 440 }, data: { label: '' } },
      ],
      edges: [
        e('e1', 's', 'a1', 'flow', { sourceHandle: 'bottom', targetHandle: 'top' }),
        e('e2', 'a1', 'd1', 'flow', { sourceHandle: 'bottom', targetHandle: 'top' }),
        { ...e('e3', 'd1', 'a2', 'flow', { sourceHandle: 'right', targetHandle: 'left' }), data: { rel: 'flow', label: '[no]' } },
        { ...e('e4', 'd1', 'a3', 'flow', { sourceHandle: 'bottom', targetHandle: 'top' }), data: { rel: 'flow', label: '[yes]' } },
        e('e5', 'a2', 'a1', 'flow', { sourceHandle: 'top', targetHandle: 'right' }),
        e('e6', 'a3', 'f', 'flow', { sourceHandle: 'bottom', targetHandle: 'top' }),
      ],
    },
  ];
}
