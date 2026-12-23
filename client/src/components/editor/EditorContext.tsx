import { createContext, useContext } from 'react';
import type { Collaborator, UmlNodeData } from '../../types';

export interface EditorCtx {
  updateNodeData: (id: string, patch: Partial<UmlNodeData>) => void;
  remoteSelections: Record<string, Collaborator[]>;
}

export const EditorContext = createContext<EditorCtx>({ updateNodeData: () => {}, remoteSelections: {} });
export const useEditor = () => useContext(EditorContext);
