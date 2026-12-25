/** Made-up companies, for anyone who wants to try the tool without a deck of their own. The files are in public/samples. */
export const SAMPLES = ["ushmatherm", "ohmsight", "sodara", "opsgrain", "lossgrid", "portlekha"] as const;
export const sampleId = (name: string) => `sample-${name}`;
/** Made-up arrival dates, in days ago, so the list looks like a working week. */
export const SAMPLE_AGE: Record<string, number> = { portlekha: 5, sodara: 2, lossgrid: 1 };
/** The one sample with a call to go with it. */
export const SAMPLE_CALL = { deal: sampleId("ushmatherm"), file: "/samples/ushmatherm-call.txt" };
