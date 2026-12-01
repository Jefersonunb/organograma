// Cofre das chefias: cifra o campo "Bolsa" no navegador.
// AES-256-GCM com chave derivada da senha das chefias (PBKDF2-SHA256).
// O banco guarda só o texto cifrado; a senha e a chave nunca saem do navegador.

const enc = new TextEncoder();
const dec = new TextDecoder();
const PREFIXO = 'enc:v1:';
const VERIFICADOR = 'picaps-cofre-chefias-ok';
export const ITERACOES = 600000;

const paraB64 = (buf) => {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 1) s += String.fromCharCode(bytes[i]);
  return btoa(s);
};
const deB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export function estaCifrado(valor) {
  return typeof valor === 'string' && valor.startsWith(PREFIXO);
}

export function novoSalt() {
  return paraB64(crypto.getRandomValues(new Uint8Array(16)));
}

export async function derivarChave(senha, saltB64, iteracoes = ITERACOES) {
  const base = await crypto.subtle.importKey('raw', enc.encode(senha.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: deB64(saltB64), iterations: iteracoes, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

// "contexto" amarra o texto cifrado ao seu dono (id da pessoa), para que
// não possa ser copiado de uma pessoa para outra sem a senha.
export async function cifrar(chave, texto, contexto) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(contexto) }, chave, enc.encode(texto));
  return `${PREFIXO}${paraB64(iv)}:${paraB64(ct)}`;
}

export async function decifrar(chave, valor, contexto) {
  if (!valor) return '';
  if (!estaCifrado(valor)) throw new Error('Valor sem proteção');
  const [ivB64, ctB64] = valor.slice(PREFIXO.length).split(':');
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(ivB64), additionalData: enc.encode(contexto) }, chave, deB64(ctB64));
  return dec.decode(pt);
}

export async function criarVerificador(chave) {
  return cifrar(chave, VERIFICADOR, 'cofre');
}

export async function senhaConfere(chave, verificador) {
  try {
    return (await decifrar(chave, verificador, 'cofre')) === VERIFICADOR;
  } catch (e) {
    return false;
  }
}
