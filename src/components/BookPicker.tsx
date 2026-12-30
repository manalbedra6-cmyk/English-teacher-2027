import { ReactNode, useId, useState } from 'react';
import { setBook } from '../utils/book';

/** زر اختيار ملف الكتاب من الجهاز. */
export function BookPicker({ children, className }: { children: ReactNode; className: string }) {
  const id = useId();
  const [error, setError] = useState('');
  return (
    <span className="inline-flex flex-col gap-2">
      <label htmlFor={id} className={`${className} cursor-pointer focus-within:outline-2`}>
        {children}
        <input
          id={id}
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
              setError('اختر ملف PDF.');
              return;
            }
            setError('');
            setBook(file);
          }}
        />
      </label>
      {error && (
        <span role="alert" className="text-sm text-[#7A4F01]">
          {error}
        </span>
      )}
    </span>
  );
}
