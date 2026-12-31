// Sempre use texto para que 007, por exemplo, mantenha os três dígitos.
export const validPin = pin => typeof pin === 'string' && /^[0-9]{3}$/.test(pin);
export const pinMessage = 'Use exatamente 3 números de 0 a 9.';

// O site envia os dados de autenticação via POST por HTTPS, sem gravá-los no navegador.
// O custo maior fica no dispositivo, uma vez por login, fora da CPU do Worker.
export async function credential(username, password) {
  if (!validPin(password)) throw new Error(pinMessage);
  const utf8 = text => new TextEncoder().encode(text);
  const key = await crypto.subtle.importKey('raw', utf8(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({
    name: 'PBKDF2', hash: 'SHA-256', iterations: 600000,
    salt: utf8('hub-de-jogos:login:v1:' + username.trim().toLowerCase())
  }, key, 256);
  return Array.from(new Uint8Array(bits), n => n.toString(16).padStart(2,'0')).join('');
}
