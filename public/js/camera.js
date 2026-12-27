// Câmera inclinada (olhando um pouco pra frente). A lógica do jogo continua num "plano" W x H:
// x = 0..W, y = 0..H (y cresce pra baixo, a nave fica embaixo). Aqui a gente só converte
// esse plano em tela: o chão fica lá embaixo (z = 0) e quem voa fica na altura ALT.
export const CAM = { ang: 35, fov: 50, ALT: 34, Q: 2.5 };

let W = 192, H = 340, a, F, hp, Y0, yRef, ca, sa;
export function configurar(w, h, opts = {}) {
  Object.assign(CAM, opts);
  W = w; H = h;
  a = CAM.ang * Math.PI / 180; ca = Math.cos(a); sa = Math.sin(a);
  F = (H / 2) / Math.tan(CAM.fov / 2 * Math.PI / 180);
  hp = F * ca;                    // altura da câmera acima do plano de voo: no meio da tela cabe W de largura
  yRef = H * 0.78;                // linha da tela onde a nave costuma ficar
  // Y0: quanto "pra frente" fica o ponto do plano de voo que aparece na linha yRef
  const ys = H / 2 - yRef, dz = -ca * F + sa * ys, tt = hp / -dz;
  Y0 = tt * (sa * F + ca * ys);
}
configurar(W, H);

// plano (x, y, altura z) -> tela [sx, sy, escala]
export function proj(x, y, z = CAM.ALT) {
  const X = x - W / 2, Yf = Y0 + (yRef - y), Zr = z - CAM.ALT - hp;
  const zc = Yf * sa - Zr * ca, yc = Yf * ca + Zr * sa;
  const e = F / zc;
  return [W / 2 + X * e, H / 2 - yc * e, e];
}
// linha da tela -> onde ela encosta no chão: [y no plano, quanto de largura do plano cabe na tela]
export function linhaDoChao(sy) {
  const ys = H / 2 - sy, dz = -ca * F + sa * ys;
  if (dz >= 0) return null;
  const hg = hp + CAM.ALT, tt = hg / -dz, Yf = tt * (sa * F + ca * ys);
  return [yRef - (Yf - Y0), tt * W];
}
// ponto da tela -> ponto do plano de voo que aparece ali (o contrário do proj; é o que põe a nave debaixo do mouse)
export function planoDeVoo(sx, sy) {
  const ys = H / 2 - sy, tt = hp / Math.max(ca * F - sa * ys, F * 0.05);
  return [W / 2 + (sx - W / 2) * tt, yRef - (tt * (sa * F + ca * ys) - Y0)];
}
// coisas "deitadas" (vistas de cima) ficam um pouco achatadas com o ângulo
export const achata = () => ca * 0.55 + 0.45;
// névoa da distância (0 perto, até ~0,6 bem longe)
export function nevoa(y) { return Math.max(0, Math.min(0.6, (H * 0.35 - y) / (H * 2.2))); }
export const dims = () => ({ W, H });
// números da câmera normal (para a cena 3D do estágio de perseguição começar exatamente igual)
export const params = () => ({ W, H, a, F, hp, Y0, yRef, ca, sa });
