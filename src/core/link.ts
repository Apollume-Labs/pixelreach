import { parseProject, ProjectError } from './schema';
import type { Project } from './types';

const PREFIX = '#p=';
const MAX_LENGTH = 200_000;

/** Puts the whole project in the part of the address that browsers never send to a server. */
export function toLinkHash(project: Project): string {
  const bytes = new TextEncoder().encode(JSON.stringify(project));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return PREFIX + btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

/** Whether an address holds a project, readable or not. */
export const isLink = (hash: string): boolean => hash.startsWith(PREFIX);

/** Reads a project from an address. Returns null when the address holds none. */
export function fromLinkHash(hash: string): Project | null {
  if (!isLink(hash)) return null;
  const code = hash.slice(PREFIX.length);
  if (code.length > MAX_LENGTH) throw new ProjectError('This link is too long to open.');
  let data: unknown;
  try {
    const binary = atob(code.replaceAll('-', '+').replaceAll('_', '/'));
    const source = new TextDecoder('utf-8', { fatal: true }).decode(
      Uint8Array.from(binary, (char) => char.charCodeAt(0)),
    );
    data = JSON.parse(source);
  } catch {
    throw new ProjectError('This link is incomplete. Ask for it again and copy all of it.');
  }
  return parseProject(data);
}
