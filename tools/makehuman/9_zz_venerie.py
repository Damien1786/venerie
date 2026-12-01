# Pilotage automatique pour le simulateur de vénerie : charge un .mhm, exporte FBX + DAE + OBJ, quitte.
import os, traceback, gui3d, mh, log
from PyQt5 import QtCore
def run():
    app = gui3d.app; out = os.environ.get('VEN_OUT', '/tmp')
    try:
        h = app.selectedHuman
        h.load(os.environ['VEN_MHM'], True)
        h.applyAllTargets()
        cm = float(os.environ.get('VEN_CM', '0') or 0)
        if cm:
            m = h.getModifier('macrodetails-height/Height'); lo, hi = 0.0, 1.0
            for _ in range(18):
                v = (lo + hi) / 2; m.setValue(v); h.applyAllTargets()
                if h.getHeightCm() > cm: hi = v
                else: lo = v
            log.message('VENERIE Height=%.3f', v)
        log.message('VENERIE hauteur %.1f cm, squelette %s, proxies %s', h.getHeightCm(), h.getSkeleton() and h.getSkeleton().name, [p.name for p in h.getProxies()])
        ex = app.mhapi.exports
        f = ex.getFBXExporter()
        try: f.feetOnGround.setSelected(True)
        except Exception: pass
        nom = os.environ.get('VEN_NOM', 'piqueux')
        for fmt in os.environ.get('VEN_FMT', 'fbx,dae').split(','):
            try:
                getattr(ex, 'exportAs' + fmt.upper())(os.path.join(out, nom + '.' + fmt), useExportsDir=False)
                log.message('VENERIE export %s ok', fmt)
            except Exception:
                log.message('VENERIE export %s ECHEC %s', fmt, traceback.format_exc())
        try:
            app.selectedHuman.save(os.path.join(out, nom + '.mhm'))
        except Exception: pass
    except Exception:
        log.message('VENERIE ECHEC %s', traceback.format_exc())
    finally:
        open(os.path.join(out, 'FINI'), 'w').write('ok')
        QtCore.QTimer.singleShot(500, lambda: os._exit(0))
def load(app):
    if os.environ.get('VEN_MHM'): QtCore.QTimer.singleShot(int(os.environ.get('VEN_DELAI', '6000')), run)
def unload(app): pass
