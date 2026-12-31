// Este valor equivale à senha. Só transita por HTTPS e nunca é persistido no navegador.
// O custo maior fica no dispositivo, uma vez por login, fora da CPU do Worker.
export async function credential(username, password) {
  const utf8 = text => new TextEncoder().encode(text);
  const key = await crypto.subtle.importKey('raw', utf8(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({
    name: 'PBKDF2', hash: 'SHA-256', iterations: 600000,
    salt: utf8('hub-de-jogos:login:v1:' + username.trim().toLowerCase())
  }, key, 256);
  return Array.from(new Uint8Array(bits), n => n.toString(16).padStart(2,'0')).join('');
}
