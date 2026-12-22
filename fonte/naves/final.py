# O último chefão (a verdadeira Nave-Mãe) e a sonda alienígena da fase do espaço. Frente (canhões) = +z. Uso: python3 final.py [final|sonda]
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forja import *
def final():
    N = Nave('final2'); N.corte = 1.3; r = np.random.RandomState(7)
    # casco central: um navio comprido em andares, proa em lança pra frente
    N.loft('Placa3', [(-4.6, chan(0, -.35, .9, .30, .5)), (-3.4, chan(0, -.40, 2.2, .50, .4)), (.2, chan(0, -.45, 2.7, .55, .4)), (2.2, chan(0, -.40, 1.6, .45, .4)), (3.6, chan(0, -.30, .5, .22, .4))], .08)
    N.loft('Placa', [(-4.1, chan(0, .28, 1.0, .28, .4, .8)), (-2.8, chan(0, .34, 1.7, .42, .35, .8)), (.3, chan(0, .34, 1.9, .46, .35, .8)), (1.9, chan(0, .24, 1.05, .32, .35, .8)), (3.1, chan(0, .08, .34, .16, .4, .8))], .06)
    N.loft('Placa2', [(-3.0, chan(0, .95, .60, .24, .4, .75)), (-1.6, chan(0, 1.05, .95, .36, .35, .75)), (.2, chan(0, 1.00, .85, .30, .35, .75)), (1.1, chan(0, .82, .40, .16, .4, .75))], .05)
    N.loft('Rubro', [(-2.5, chan(0, 1.42, .16, .10, .4, .6)), (-1.3, chan(0, 1.62, .26, .20, .4, .6)), (.0, chan(0, 1.40, .18, .12, .4, .6))], .03); N.caixa('Janela', (0, 1.50, -.62), (.20, .05, .10), 0); N.caixa('Janela', (0, 1.24, .62), (.30, .04, .05), 0)
    for z in np.arange(-2.6, 1.6, .42): [N.caixa('Janela', (x, .46, z), (.035, .05, .11), 0) for x in (-1.83 + .0 * z, 1.83)]
    for z in np.arange(-3.0, 1.4, .34): [N.caixa('Janela', (x, -.30, z), (.03, .04, .09), 0) for x in (-2.52, 2.52) if r.rand() < .8]
    # asas em meia-lua que avançam e terminam nos canhões
    N.esp = True
    def gomo(mat, a, b, w0, w1, h0, h1, y0, y1, bis=.06): v = []; [v.extend([(c[0] + s * w * n[0], y + t * h, c[1] + s * w * n[1]) for s in (-1, 1) for t in (-1, 1)] + [(c[0] + s * w * .7 * n[0], y + h * 1.45, c[1] + s * w * .7 * n[1]) for s in (-1, 1)]) for c, w, h, y, n in ((a, w0, h0, y0, na), (b, w1, h1, y1, nb))]; N.peca(mat, v, None, bis)
    C = [(1.6, -2.6), (2.9, -2.7), (4.1, -2.3), (5.1, -1.45), (5.7, -.35), (5.75, .75), (5.3, 1.7)]; W_ = [1.30, 1.15, 1.02, .90, .80, .70, .55]
    nor = []
    for i in range(len(C)): p, q = C[max(0, i - 1)], C[min(len(C) - 1, i + 1)]; d = np.array(q) - np.array(p); d = d / np.linalg.norm(d); nor.append((-d[1], d[0]))
    for i in range(len(C) - 1):
        na, nb = nor[i], nor[i + 1]; gomo(('Placa', 'Placa2', 'Placa3')[i % 3], C[i], C[i + 1], W_[i], W_[i + 1], .26, .24, -.05, -.05)
        m = (np.array(C[i]) + np.array(C[i + 1])) / 2; n = np.array(nor[i]); gomo('Rubro' if i % 2 else 'Placa3', C[i], C[i + 1], W_[i] * .28, W_[i + 1] * .28, .16, .15, .42, .40, .03)
        for s in (-1, 1): q = m + n * s * W_[i] * .98; N.caixa('Janela', (q[0], -.02, q[1]), (.09, .045, .09), 0)
        q = m + n * -W_[i] * .52; N.caixa('Placa3', (q[0], .42, q[1]), (.20, .14, .20), .04, 'corpo', (.7, .7)); q = m + n * W_[i] * .5; N.cil('Escuro', (q[0], .3, q[1]), (q[0], .62, q[1]), .13, .09, 6, .02)
    # espinhos de trás e braços do meio
    for x, z, l in ((1.0, -4.2, 1.5), (2.3, -3.9, 1.1), (3.6, -3.4, .9), (4.9, -2.4, .8)): N.cil('Placa3', (x, .0, z + .5), (x * 1.06, .1, z - l), .22, .03, 6, .02); N.cil('Rubro', (x, .0, z + .35), (x, .0, z + .15), .25, None, 6, .01)
    N.asa('Placa3', [(1.9, -.1, .6, .34), (4.9, -.1, .1, .24), (5.0, -.1, .7, .24), (1.9, -.1, 1.5, .34)], .05); N.caixa('Janela', (3.4, .06, .75), (.5, .03, .05), 0)
    for i in range(3): N.bocal((.75 + i * .85, -.35, 0), .01, .01) if 0 else None
    for x, rr in ((.55, .42), (1.55, .34), (2.6, .26)): N.cil('Escuro', (x, -.35, -3.6 - .3 * (x < 1)), (x, -.35, -4.75), rr, rr * .9, 10, .03); N.cil('Janela', (x, -.35, -4.72), (x, -.35, -4.80), rr * .7, None, 10, 0)
    N.esp = False
    # canhões de raio (partes soltas: somem quando a gente destrói)
    def canhao(no, x, z, k):
        N.em((x, .10, z), None, k); N.cil('Placa3', (0, 0, -.7), (0, 0, .1), .62, .56, 10, .05, no); N.cil('Placa2', (0, 0, .0), (0, 0, .35), .66, .66, 10, .04, no); N.cil('Escuro', (0, 0, .35), (0, 0, 1.15), .46, .40, 10, .04, no); N.cil('Rubro', (0, 0, .62), (0, 0, .78), .50, None, 10, .02, no); N.cil('Placa2', (0, 0, 1.10), (0, 0, 1.30), .50, .56, 10, .03, no); N.cil('Luz', (0, 0, 1.28), (0, 0, 1.33), .40, None, 10, 0, no); N.cil('Luz', (0, 0, .18), (0, 0, .24), .675, None, 10, 0, no)
        for a in range(4): t = np.pi / 4 + a * np.pi / 2; c, s = np.cos(t), np.sin(t); N.peca('Placa', [(c * u + dx, s * u + dy, w) for u, w in ((.55, -.4), (.75, .3), (.62, 1.15), (.45, 1.1)) for dx, dy in ((.07 * s, -.07 * c), (-.07 * s, .07 * c))], None, .02, no)
        N.em()
    canhao('Canhao0', -5.15, 1.75, 1.0); canhao('Canhao1', 5.15, 1.75, 1.0); canhao('Canhao2', 0, 2.55, 1.18)
    return N
def sonda():   # sonda alienígena: olho no meio de três garras
    N = Nave('sonda'); N.corte = 60; N.torno('Placa3', [(0, .5), (.9, .45), (1.25, .1), (1.1, -.25), (0, -.5)], 10); N.torno('Rubro', [(1.15, .16), (1.42, .1), (1.42, -.04), (1.12, -.1)], 10); N.torno('Luz', [(0, .72), (.45, .66), (.62, .45), (0, .45)], 8)
    for a in (0, 120, 240): N.em(R=rot(0, a, 0)); N.asa('Placa2', [(-.35, .05, .9, .26), (-.55, .0, 1.9, .16), (-.12, -.1, 2.9, .05), (.12, -.1, 2.9, .05), (.55, 0, 1.9, .16), (.35, .05, .9, .26)], .02); N.caixa('Janela', (0, .13, 1.75), (.09, .03, .22), 0)
    N.em(); return N
if __name__ == '__main__':
    d = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/modelos')
    for n in sys.argv[1:] or ['final', 'sonda']: (final() if n == 'final' else sonda()).salvar(d + ('/chefes' if n == 'final' else '/inim'))
