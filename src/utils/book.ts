import { useSyncExternalStore } from 'react';

/** الكتاب يبقى في ذاكرة المتصفح فقط: لا يُرفع إلى الخادم ولا يُحفظ. */
export interface Book {
  file: File;
  url: string;
}

let book: Book | null = null;
const listeners = new Set<() => void>();

export function setBook(file: File | null) {
  if (book) URL.revokeObjectURL(book.url);
  book = file ? { file, url: URL.createObjectURL(file) } : null;
  listeners.forEach((fn) => fn());
}

export function useBook(): Book | null {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => book
  );
}
