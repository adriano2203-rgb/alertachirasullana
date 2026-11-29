import {solveChallenge} from './vendor/altcha/index.js';

self.addEventListener('message',async ({data}) => {
  try {
    const {algorithm,challenge,salt,signature,maxnumber} = data;
    if (algorithm !== 'SHA-256' || !Number.isInteger(maxnumber) || maxnumber<1 || maxnumber>90000) {
      throw new Error('Reto inválido');
    }
    const solution = await solveChallenge(challenge,salt,algorithm,maxnumber).promise;
    self.postMessage(solution ? {algorithm,challenge,salt,signature,number:solution.number} : null);
  } catch {
    self.postMessage(null);
  }
});
