// Lets plain Node load src/logic's extensionless imports (Vite resolves them in the app).
import { registerHooks } from 'node:module';
registerHooks({
    resolve(specifier, context, next) {
        try { return next(specifier, context); }
        catch (e) {
            if (e.code === 'ERR_MODULE_NOT_FOUND' && specifier.startsWith('.') && !/\.[mc]?[jt]s$/.test(specifier)) {
                try { return next(specifier + '.ts', context); } catch {}
                return next(specifier + '.js', context);
            }
            throw e;
        }
    }
});
