
import { defineConfig } from 'vite';
import type { Plugin, Connect } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function findPython(): string {
  // Prefer a local/project venv that has basic-pitch installed.
  const candidates = [
    // workspace reference venv (moved with this workspace)
    path.resolve(__dirname, '..', '..', 'references', 'surinukeru-kokoro', '.venv', 'Scripts', 'python.exe'),
    // local venv next to app
    path.resolve(__dirname, '.venv', 'Scripts', 'python.exe'),
    // old location (back-compat)
    'C:\\Users\\sezar\\Documents\\Default Project\\surinukeru-kokoro-sky-sheet\\.venv\\Scripts\\python.exe',
  ];
  for (const c of candidates) {
    try { if (fs.existsSync(c)) return c; } catch {}
  }
  // fall back to system python
  return 'python';
}

function run(cmd: string, args: string[], cwd: string): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd, windowsHide: true });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += d.toString(); });
    child.stderr.on('data', (d) => { stderr += d.toString(); });
    child.on('error', (err) => resolve({ code: 127, stdout, stderr: stderr + '\n' + String(err) }));
    child.on('close', (code) => resolve({ code: code ?? 1, stdout, stderr }));
  });
}

async function readBody(req: Connect.IncomingMessage, limitBytes = 80 * 1024 * 1024): Promise<Buffer> {
  return await new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (c: Buffer) => {
      total += c.length;
      if (total > limitBytes) {
        reject(new Error('File is too large (max 80 MB).'));
        req.destroy();
        return;
      }
      chunks.push(Buffer.from(c));
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function safeName(name: string): string {
  const base = path.basename(name || 'audio');
  return base.replace(/[^a-zA-Z0-9._\- ]+/g, '_').slice(0, 120) || 'audio';
}

function transcribeApi(): Plugin {
  const handler: Connect.NextHandleFunction = async (req, res) => {
    if (req.method !== 'POST') {
      res.statusCode = 405;
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ error: 'Use POST.' }));
      return;
    }
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    const name = safeName((url.searchParams.get('name') || 'audio.mp3').toString());
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sky-transcribe-'));
    const inPath = path.join(tmpDir, name);
    const outPath = path.join(tmpDir, path.basename(name, path.extname(name)) + '.mid');
    try {
      const body = await readBody(req);
      if (!body.length) {
        res.statusCode = 400;
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ error: 'Empty file.' }));
        return;
      }
      fs.writeFileSync(inPath, body);

      const python = findPython();
      // Run a small inline script that uses basic_pitch. This avoids relying on the
      // transcribe_mp3.py CLI shape and gives us a clear error.
      const pyCode = `
import sys, pathlib, traceback
inp = sys.argv[1]
out = sys.argv[2]
try:
    from basic_pitch.inference import predict
    model_output, midi_data, note_events = predict(inp)
    midi_data.write(out)
    # sanity: ensure file exists and has size
    p = pathlib.Path(out)
    if not p.exists() or p.stat().st_size == 0:
        print('ERROR: MIDI was not created.', file=sys.stderr)
        sys.exit(2)
    print('ok')
except Exception:
    traceback.print_exc()
    sys.exit(1)
`;
      const result = await run(python, ['-c', pyCode, inPath, outPath], __dirname);

      if (result.code !== 0 || !fs.existsSync(outPath)) {
        const detail = (result.stderr || result.stdout || '').trim();
        // Friendly message for missing basic-pitch
        const missing = /No module named '?basic_pitch'?|ModuleNotFoundError:.*basic_pitch/i.test(detail);
        const msg = missing
          ? 'Audio-to-notes needs the "basic-pitch" Python package. Install it once, then try again: pip install basic-pitch'
          : ('Could not convert this audio to notes. ' + (detail ? ('Details: ' + detail.slice(-1200)) : ''));
        res.statusCode = 500;
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ error: msg }));
        return;
      }

      const midi = fs.readFileSync(outPath);
      res.statusCode = 200;
      res.setHeader('content-type', 'audio/midi');
      res.setHeader('content-disposition', 'attachment; filename="transcribed.mid"');
      res.end(midi);
    } catch (err: any) {
      res.statusCode = 500;
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ error: err?.message || 'Conversion failed.' }));
    } finally {
      try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
    }
  };

  return {
    name: 'transcribe-api',
    configureServer(server) {
      server.middlewares.use('/api/transcribe', handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/transcribe', handler);
    },
  };
}

export default defineConfig({
  server: { port: 5175, strictPort: true, host: '127.0.0.1' },
  preview: { port: 4174, strictPort: true, host: '127.0.0.1' },
  plugins: [transcribeApi()],
});
