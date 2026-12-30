import { ReactNode, useId, useState } from 'react';
import { photoToJpeg } from '../utils/files';

interface PhotoPickerProps {
  children: ReactNode;
  className: string;
  disabled?: boolean;
  onPhoto: (jpegBase64: string) => void;
}

/** يفتح الكاميرا على الهاتف، أو اختيار صورة على الحاسوب. */
export function PhotoPicker({ children, className, disabled, onPhoto }: PhotoPickerProps) {
  const id = useId();
  const [error, setError] = useState('');
  return (
    <div className="space-y-2">
      <label
        htmlFor={id}
        className={`${className} focus-within:outline-2 ${
          disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
        }`}
      >
        {children}
        <input
          id={id}
          type="file"
          accept="image/*"
          capture="environment"
          disabled={disabled}
          className="sr-only"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            try {
              const jpeg = await photoToJpeg(file);
              setError('');
              onPhoto(jpeg);
            } catch {
              setError('تعذّر فتح هذه الصورة. جرّب صورة JPG أو PNG.');
            }
          }}
        />
      </label>
      {error && (
        <p role="alert" className="text-lg text-[#7A4F01]">
          {error}
        </p>
      )}
    </div>
  );
}
