import { z } from "zod";

// Zod checks whether it may compile validators with eval, for speed. Our
// security policy forbids eval, so the check only fills the console with
// warnings. Plain validation is plenty fast for our forms.
z.config({ jitless: true });
