# Fabrique vache.glb et mouton.glb (peau, squelette, allures) et les robes. Usage : python3 tout.py SORTIE ; la reduction du maillage : reduire.mjs (glTF-Transform + meshoptimizer).
import sys,os,subprocess
from lib import *; from forme import *; import squelette as sq, robes
def main(o,texte=True):
    if texte:
        for n,f in (('vache',robes.robes_vache),('mouton',robes.robes_mouton)):
            for k,a in f(f'{o}/{n}_t0.jpg').items(): open(f'{o}/robe_{k}.jpg','wb').write(robes.jpg(a,512,80))
    for n,f,k in (('vache',vache,'MONTBELIARDE'),('mouton',mouton,'BLANC')):
        Q,U,F,X=f(True); S=sq.SQ[n]; B=sq.bones(S); J,W=sq.poids(S,B,Q,F,X); saveglb(f'{o}/{n}.glb',Q,normals(Q,F),U,F,open(f'{o}/robe_{k}.jpg','rb').read(),J,W,B,sq.anims(n,S,B)); print(n,os.path.getsize(f'{o}/{n}.glb')//1024,'Ko')
main(sys.argv[1],len(sys.argv)<3)
