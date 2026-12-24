// The module worker that Progress between saves reads a save in, so that the page and the game keep moving (squadread.js).
import { serve } from './savepieces.js';
import { SquadReader, SQUAD_CALLS } from './squadread.js';

serve(self, { open: (blob) => SquadReader.open(blob), calls: SQUAD_CALLS });
