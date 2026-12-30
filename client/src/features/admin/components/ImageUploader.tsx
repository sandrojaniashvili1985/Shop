import { ChevronLeft, ChevronRight, ImagePlus, Link2, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type DragEvent } from 'react';
import { Button, Spinner } from '@/components/ui';
import { cn } from '@/lib/cn';
import { pluralize } from '@/lib/format';
import { t } from '@/lib/i18n';
import { toast } from '@/stores/toastStore';
import { useUploadImage } from '../hooks';

const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_BYTES = 5 * 1024 * 1024;

function isValidImageUrl(value: string) {
  return /^\/\S+$/.test(value) || /^https?:\/\/\S+$/i.test(value);
}

function validateFiles(files: File[]) {
  const valid: File[] = [];
  for (const file of files) {
    if (!ACCEPTED.includes(file.type)) toast.error(t('“{name}” is not a supported image', { name: file.name }), { description: t('Use JPG, PNG, WebP or GIF.') });
    else if (file.size > MAX_BYTES) toast.error(t('“{name}” is too large', { name: file.name }), { description: t('Images must be 5 MB or smaller.') });
    else valid.push(file);
  }
  return valid;
}

interface PendingUpload {
  id: number;
  name: string;
  preview: string;
}

let pendingId = 0;

function UrlAdder({ onAdd, disabled }: { onAdd: (url: string) => void; disabled?: boolean }) {
  const id = useId();
  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const add = () => {
    const value = url.trim();
    if (!value) return;
    if (!isValidImageUrl(value)) {
      setError(t('Enter an absolute URL (https://…) or a path starting with /'));
      return;
    }
    onAdd(value);
    setUrl('');
    setError(null);
  };
  return (
    <div>
      <label htmlFor={id} className="sr-only">
        {t('Image URL')}
      </label>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Link2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input
            id={id}
            type="url"
            inputMode="url"
            value={url}
            disabled={disabled}
            onChange={(e) => {
              setUrl(e.target.value);
              setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                add();
              }
            }}
            placeholder={t('Paste image URL, e.g. /images/products/…')}
            aria-invalid={!!error || undefined}
            className="h-10 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15 disabled:bg-slate-50"
          />
        </div>
        <Button variant="outline" size="sm" className="h-10" onClick={add} disabled={disabled || !url.trim()}>
          {t('Add')}
        </Button>
      </div>
      {error && <p className="mt-1 text-xs font-medium text-rose-600">{error}</p>}
    </div>
  );
}

function useSequentialUploads(onUploaded: (url: string) => void) {
  const upload = useUploadImage();
  const [pending, setPending] = useState<PendingUpload[]>([]);
  const callback = useRef(onUploaded);
  useEffect(() => {
    callback.current = onUploaded;
  });

  const start = async (files: File[]) => {
    const items = files.map((file) => ({ file, entry: { id: ++pendingId, name: file.name, preview: URL.createObjectURL(file) } }));
    setPending((p) => [...p, ...items.map((i) => i.entry)]);
    for (const { file, entry } of items) {
      try {
        const { url } = await upload.mutateAsync(file);
        callback.current(url);
      } catch {
        // error toast is handled by the mutation
      } finally {
        URL.revokeObjectURL(entry.preview);
        setPending((p) => p.filter((x) => x.id !== entry.id));
      }
    }
  };

  return { pending, start };
}

interface ImageUploaderProps {
  value: string[];
  onChange: (urls: string[]) => void;
  max?: number;
  error?: string;
}

/** Multi-image field: upload (click or drag & drop), add by URL, reorder and remove. The first image is the cover. */
export function ImageUploader({ value, onChange, max = 10, error }: ImageUploaderProps) {
  const inputId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);

  const { pending, start } = useSequentialUploads((url) => {
    latest.current = [...latest.current, url];
    onChange(latest.current);
  });

  const remaining = max - value.length - pending.length;

  const handleFiles = (list: FileList | null) => {
    if (!list?.length) return;
    let files = validateFiles(Array.from(list));
    if (files.length > remaining) {
      toast.warning(t('You can add {count} more', { count: pluralize(remaining, 'image') }), { description: t('Products can have up to {max} images.', { max }) });
      files = files.slice(0, Math.max(0, remaining));
    }
    if (files.length) void start(files);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= value.length) return;
    const next = [...value];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };

  const addUrl = (url: string) => {
    if (remaining <= 0) {
      toast.warning(t('Products can have up to {max} images', { max }));
      return;
    }
    if (value.includes(url)) {
      toast.info(t('This image is already added'));
      return;
    }
    onChange([...value, url]);
  };

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!dragging) setDragging(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={onDrop}
        className={cn(
          'flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-colors',
          dragging ? 'border-brand-400 bg-brand-50/60' : error ? 'border-rose-300 bg-rose-50/30' : 'border-slate-300 bg-slate-50/60 hover:border-slate-400',
        )}
      >
        <span className="mb-3 flex size-11 items-center justify-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
          <ImagePlus className="size-5" aria-hidden />
        </span>
        <p className="text-sm font-medium text-slate-900">
          {t('Drag & drop images here, or')} 
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={remaining <= 0}
            className="font-semibold text-brand-600 underline-offset-4 hover:underline disabled:text-slate-400"
          >
            {t('browse files')}
          </button>
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {t('JPG, PNG, WebP or GIF up to 5 MB · {value}/{max} images', { value: value.length, max })}
        </p>
        <input
          ref={fileInput}
          id={inputId}
          type="file"
          accept={ACCEPTED.join(',')}
          multiple
          className="sr-only"
          tabIndex={-1}
          aria-label={t('Upload images')}
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      <UrlAdder onAdd={addUrl} disabled={remaining <= 0} />

      {error && (
        <p role="alert" className="text-xs font-medium text-rose-600">
          {error}
        </p>
      )}

      {(value.length > 0 || pending.length > 0) && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5" aria-label={t('Product images')}>
          {value.map((url, i) => (
            <li
              key={`${url}-${i}`}
              className={cn(
                'group relative aspect-square overflow-hidden rounded-xl border bg-slate-50',
                i === 0 ? 'border-brand-300 ring-2 ring-brand-100' : 'border-slate-200',
              )}
            >
              <img src={url} alt={t('Product image {i}', { i: i + 1 })} className="size-full object-cover" />
              {i === 0 && (
                <span className="absolute left-2 top-2 rounded-full bg-slate-900/85 px-2 py-0.5 text-[11px] font-semibold text-white">{t('Cover')}</span>
              )}
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-slate-900/70 to-transparent p-1.5 pt-6 opacity-100 transition-opacity md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100">
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => move(i, i - 1)}
                    disabled={i === 0}
                    className="rounded-lg bg-white/90 p-1.5 text-slate-700 hover:bg-white disabled:opacity-40"
                    aria-label={t('Move image {i} left', { i: i + 1 })}
                  >
                    <ChevronLeft className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(i, i + 1)}
                    disabled={i === value.length - 1}
                    className="rounded-lg bg-white/90 p-1.5 text-slate-700 hover:bg-white disabled:opacity-40"
                    aria-label={t('Move image {i} right', { i: i + 1 })}
                  >
                    <ChevronRight className="size-4" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onChange(value.filter((_, idx) => idx !== i))}
                  className="rounded-lg bg-white/90 p-1.5 text-rose-600 hover:bg-white"
                  aria-label={t('Remove image {i}', { i: i + 1 })}
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </li>
          ))}
          {pending.map((p, i) => (
            <li key={p.id} className="relative aspect-square overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
              <img src={p.preview} alt="" className="size-full object-cover opacity-40 blur-[1px]" />
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-brand-700">
                <Spinner className="size-6" label={t('Uploading {name}', { name: p.name })} />
                <span className="text-xs font-semibold">{i === 0 ? t('Uploading…') : t('Queued')}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Single image field (category image, brand logo): upload or URL with preview. */
export function SingleImageField({ value, onChange, label, error }: { value: string; onChange: (url: string) => void; label: string; error?: string }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const { pending, start } = useSequentialUploads(onChange);
  const uploading = pending.length > 0;

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-slate-700">{label}</p>
      <div className="flex items-start gap-4">
        <div className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
          {value ? (
            <img src={value} alt="" className="size-full object-contain p-1" />
          ) : (
            <ImagePlus className="size-6 text-slate-300" aria-hidden />
          )}
          {uploading && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/80 text-brand-600">
              <Spinner className="size-5" label={t('Uploading image')} />
            </div>
          )}
          {value && !uploading && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="absolute right-1 top-1 rounded-md bg-white/90 p-0.5 text-slate-600 shadow-sm hover:text-rose-600"
              aria-label={t('Remove image')}
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Upload className="size-4" />}
            loading={uploading}
            onClick={() => fileInput.current?.click()}
          >
            {uploading ? t('Uploading…') : t('Upload image')}
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept={ACCEPTED.join(',')}
            className="sr-only"
            tabIndex={-1}
            aria-label={t('Upload {label}', { label })}
            onChange={(e) => {
              const files = validateFiles(Array.from(e.target.files ?? [])).slice(0, 1);
              e.target.value = '';
              if (files.length) void start(files);
            }}
          />
          <UrlAdder onAdd={onChange} />
        </div>
      </div>
      {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
    </div>
  );
}
