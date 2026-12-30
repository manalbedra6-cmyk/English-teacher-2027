/** الرفع التلقائي: ما دام npm run dev يعمل، يُرفع كل تعديل إلى GitHub بعد نصف دقيقة من آخر حفظ. */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const QUIET_MS = 30_000;
const SECRET = /AIza[\w-]{30,}|\bAQ\.[\w-]{20,}/;

function git(...args: string[]): Promise<{ ok: boolean; out: string }> {
  return new Promise((resolve) => {
    execFile(
      'git',
      args,
      { cwd: DIR, windowsHide: true, maxBuffer: 50_000_000, timeout: 180_000 },
      (err, stdout, stderr) => resolve({ ok: !err, out: `${stdout}${stderr}`.trim() })
    );
  });
}

let lastNote = '';
function note(text: string) {
  if (text !== lastNote) console.log(`[GitHub] ${text}`);
  lastNote = text;
}

function newestChange(files: string[]): number {
  return Math.max(
    0,
    ...files.map((f) => {
      try {
        return fs.statSync(path.join(DIR, f)).mtimeMs;
      } catch {
        return 0;
      }
    })
  );
}

async function push() {
  const branch = (await git('branch', '--show-current')).out;
  let res = await git('push', '-u', 'origin', branch);
  if (!res.ok && /rejected|fetch first/i.test(res.out)) {
    await git('pull', '--rebase', 'origin', branch);
    res = await git('push', '-u', 'origin', branch);
  }
  note(
    res.ok
      ? `تم رفع آخر تعديل ${new Date().toLocaleTimeString('fr-DZ')}`
      : `لم يتم الرفع، سأعيد المحاولة. السبب: ${res.out.split('\n').at(-1) ?? ''}`
  );
}

async function tick() {
  const status = (await git('-c', 'core.quotepath=off', 'status', '--porcelain', '-uall')).out;
  const files = status.split('\n').filter(Boolean).map((l) => l.replace(/^.{1,2}\s+/, '').replace(/^.* -> /, '').replace(/^"|"$/g, ''));
  if (files.length > 0) {
    if (Date.now() - newestChange(files) < QUIET_MS) return;
    await git('add', '-A');
    const staged = await git('diff', '--cached', '-U0');
    if (SECRET.test(staged.out)) {
      await git('reset', '-q');
      note('توقّف الرفع: يوجد مفتاح Gemini داخل أحد الملفات. احذفه من الملف، ومكانه .env فقط.');
      return;
    }
    const done = await git('commit', '-q', '-m', `تحديث ${new Date().toLocaleString('fr-DZ')}`);
    if (!done.ok) return note(`تعذّر حفظ النسخة: ${done.out.split('\n').at(-1) ?? ''}`);
  }
  const remote = await git('remote', 'get-url', 'origin');
  if (!remote.ok) return note('المشروع جاهز. اضغط Publish Branch في VS Code مرة واحدة لربطه بـ GitHub.');
  const ahead = await git('rev-list', '--count', '@{u}..HEAD');
  if (!ahead.ok || Number(ahead.out) > 0) await push();
}

export async function startSync() {
  if (!(await git('--version')).ok) {
    return note('برنامج Git غير مثبّت، لذلك لا يعمل الرفع التلقائي. الموقع يعمل بشكل عادي.');
  }
  if (!fs.existsSync(path.join(DIR, '.git'))) await git('init', '-b', 'main');
  if (!(await git('config', 'user.email')).out) {
    await git('config', 'user.name', 'student');
    await git('config', 'user.email', 'student@example.invalid');
  }
  const loop = async () => {
    try {
      await tick();
    } catch (err) {
      note(`خطأ في الرفع: ${err instanceof Error ? err.message : ''}`);
    }
    setTimeout(loop, 15_000);
  };
  void loop();
}
