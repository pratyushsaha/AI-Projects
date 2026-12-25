/** Made-up companies, for anyone who wants to try the tool without a deck of their own. The files are in public/samples. */
export const SAMPLES = ["ushmatherm", "ohmsight", "sodara", "opsgrain", "lossgrid", "portlekha"] as const;
export const sampleId = (name: string) => `sample-${name}`;
/** The one sample with a call to go with it. */
export const SAMPLE_CALL = { deal: sampleId("ushmatherm"), file: "/samples/ushmatherm-call.txt" };
