import bcrypt from 'bcrypt';

async function hashPassword(plainPassword) {
  // The 'saltRounds' determines the cost factor. 
  // 10-12 is generally recommended for a good balance of security/speed.
  const saltRounds = 10;
  const hash = await bcrypt.hash(plainPassword, saltRounds);
  return hash;
}

// Usage Example
const hashedPassword = await hashPassword('12345');


console.log(hashedPassword);

// 12345
// $2b$10$QDyvSb6Ns2.Fk7xw8a6TaO8PM7wujMW3k6hoHYP/tIjOeSDAj2iSO

// $2b$10$howWC0ARFHyHr5YMQNVFk.UWu1D3V8QqxMDPRpKkE3QE4qtfJaq32