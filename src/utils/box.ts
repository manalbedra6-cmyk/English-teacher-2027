import { useSyncExternalStore } from 'react';
import { BoxQuestion, BoxSet } from '../types/box';
import { importPages } from './importFile';

/**
 * على حاسوب صاحب المشروع تُحفظ الفصول في مجلد exercises فترتفع مع المشروع.
 * على الرابط العام تبقى الفصول المضافة في متصفح من أضافها (IndexedDB).
 */
interface BoxState {
  sets: BoxSet[];
  local: string[];
  canSave: boolean;
}
let state: BoxState = { sets: [], local: [], canSave: false };
const listeners = new Set<() => void>();
const set = (next: Partial<BoxState>) => {
  state = { ...state, ...next };
  listeners.forEach((fn) => fn());
};

export const useBox = () =>
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => state
  );

function store<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('english4ap', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('sets', { keyPath: 'id' });
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('sets', mode);
      const req = run(tx.objectStore('sets'));
      tx.oncomplete = () => {
        open.result.close();
        resolve(req.result);
      };
      tx.onerror = () => reject(tx.error);
    };
  });
}

export async function refreshBox(): Promise<void> {
  const [remote, local] = await Promise.all([
    fetch('/api/exercises')
      .then((r) => r.json() as Promise<{ sets: BoxSet[]; canSave: boolean }>)
      .catch(() => ({ sets: [], canSave: false })),
    store<BoxSet[]>('readonly', (s) => s.getAll()).catch(() => [] as BoxSet[]),
  ]);
  set({ sets: [...remote.sets, ...local], local: local.map((s) => s.id), canSave: remote.canSave });
}

export async function saveBoxSet(item: BoxSet): Promise<void> {
  if (state.canSave && !state.local.includes(item.id)) {
    const res = await fetch('/api/exercises/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item),
    });
    if (!res.ok) throw new Error('تعذّر حفظ هذا الفصل.');
  } else {
    await store('readwrite', (s) => s.put(item));
  }
  await refreshBox();
}

export async function deleteBoxSet(id: string): Promise<void> {
  if (state.local.includes(id)) await store('readwrite', (s) => s.delete(id));
  else await fetch(`/api/exercises/${id}`, { method: 'DELETE' });
  await refreshBox();
}

/** ملف واحد يصبح فصلًا واحدًا، ولو كان فيه عدة صفحات. */
export async function addFile(file: File, onStep: (text: string) => void): Promise<BoxSet> {
  onStep('نفتح الملف…');
  const pages = await importPages(file);
  const questions: BoxQuestion[] = [];
  const images: string[] = [];
  let title = '';
  let failure = '';
  for (const [i, page] of pages.entries()) {
    onStep(pages.length > 1 ? `نقرأ الصفحة ${i + 1} من ${pages.length}…` : 'نقرأ التمارين…');
    const res = await fetch('/api/exercises/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(page),
    }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as {
      title?: string;
      questions?: Array<BoxQuestion & { needsImage: boolean }>;
      error?: string;
    } | null;
    if (!res?.ok || !data?.questions) {
      failure = data?.error ?? 'تعذّر الاتصال بالخادم.';
      if (res?.status === 429) break;
      continue;
    }
    title ||= data.title ?? '';
    let index: number | undefined;
    if (page.photo && data.questions.some((q) => q.needsImage)) {
      index = images.push(`data:image/jpeg;base64,${page.photo}`) - 1;
    }
    for (const { needsImage, ...q } of data.questions) {
      questions.push({ ...q, id: `q${questions.length + 1}`, ...(needsImage ? { image: index } : {}) });
    }
  }
  if (questions.length === 0) throw new Error(failure || 'لم نجد تمارين إنجليزية واضحة في هذا الملف.');
  const item: BoxSet = {
    id: `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    title: title || file.name.replace(/\.[^.]+$/, ''),
    createdAt: Date.now(),
    images,
    questions,
  };
  onStep('نحفظ الفصل…');
  await saveBoxSet(item);
  if (failure) throw new Error(`أضفنا الفصل، لكن بعض صفحاته لم تُقرأ. ${failure}`);
  return item;
}
