// npm start — запустить с автообновлением; npm run build — собрать папку site
import fs from 'node:fs';
import * as esbuild from 'esbuild';

const serve = process.argv.includes('--serve');
fs.rmSync('site', { recursive: true, force: true });
fs.cpSync('public', 'site', { recursive: true });
const options = {
    entryPoints: { app: 'src/demo/entry.js', 'app-css': 'src/app.css' },
    entryNames: '[name]', outdir: 'site', bundle: true, format: 'iife',
    charset: 'utf8', target: 'es2022', external: ['*.ttf'], logLevel: 'info',
    plugins: [{ name: 'copy', setup(b) { b.onEnd(() => {
        fs.cpSync('public', 'site', { recursive: true });
        if (fs.existsSync('site/app-css.css')) fs.renameSync('site/app-css.css', 'site/app.css');
    }); } }],
};
if (serve) {
    const context = await esbuild.context(options);
    await context.watch();
    const port = Number(process.env.PORT) || 5173;
    await context.serve({ host: '127.0.0.1', port, servedir: 'site' });
    console.log(`Открой http://127.0.0.1:${port} — после правки сохрани файл и обнови страницу`);
} else {
    await esbuild.build(options);
}
