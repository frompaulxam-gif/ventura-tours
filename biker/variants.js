// Verified VA-JK-01 review variants — design-review proofs only (not factory specs).
export const FRONT_SPEC = {
  id: 'front',
  label: 'Front',
  subtitle: 'Venture red chest script on off-white band',
  texture: './assets/textures/front-body.png',
  proof: './assets/proofs/front.png',
};

export const VARIANT_GROUPS = [
  {
    id: 'one-tiger',
    label: 'One tiger',
    items: [
      {
        id: 'one-tiger-diagonal',
        group: 'One tiger',
        label: 'Diagonal',
        fullName: 'One tiger — Diagonal',
        defaultWriting: true,
        texture: './assets/textures/back-one-tiger-diagonal.png',
        proof: './assets/proofs/back-one-tiger-diagonal.png',
        textureWithoutWriting: './assets/textures/back-one-tiger-diagonal-without-writing.png',
        proofWithoutWriting: './assets/proofs/back-one-tiger-diagonal-without-writing.png',
      },
      {
        id: 'one-tiger-curled',
        group: 'One tiger',
        label: 'Curled',
        fullName: 'One tiger — Curled',
        defaultWriting: true,
        texture: './assets/textures/back-one-tiger-curled.png',
        proof: './assets/proofs/back-one-tiger-curled.png',
        textureWithoutWriting: './assets/textures/back-one-tiger-curled-without-writing.png',
        proofWithoutWriting: './assets/proofs/back-one-tiger-curled-without-writing.png',
      },
      {
        id: 'one-tiger-large-rose',
        group: 'One tiger',
        label: 'Large rose',
        fullName: 'One tiger — Large rose',
        defaultWriting: true,
        texture: './assets/textures/back-one-tiger-large-rose.png',
        proof: './assets/proofs/back-one-tiger-large-rose.png',
        textureWithoutWriting: './assets/textures/back-one-tiger-large-rose-without-writing.png',
        proofWithoutWriting: './assets/proofs/back-one-tiger-large-rose-without-writing.png',
      },
    ],
  },
  {
    id: 'two-tigers',
    label: 'Two tigers',
    items: [
      {
        id: 'two-tigers-diagonal',
        group: 'Two tigers',
        label: 'Diagonal',
        fullName: 'Two tigers — Diagonal',
        defaultWriting: true,
        texture: './assets/textures/back-two-tigers-diagonal.png',
        proof: './assets/proofs/back-two-tigers-diagonal.png',
        textureWithoutWriting: './assets/textures/back-two-tigers-diagonal-without-writing.png',
        proofWithoutWriting: './assets/proofs/back-two-tigers-diagonal-without-writing.png',
      },
      {
        id: 'two-tigers-curled',
        group: 'Two tigers',
        label: 'Curled',
        fullName: 'Two tigers — Curled',
        defaultWriting: true,
        texture: './assets/textures/back-two-tigers-curled.png',
        proof: './assets/proofs/back-two-tigers-curled.png',
        textureWithoutWriting: './assets/textures/back-two-tigers-curled-without-writing.png',
        proofWithoutWriting: './assets/proofs/back-two-tigers-curled-without-writing.png',
      },
      {
        id: 'two-tigers-large-rose',
        group: 'Two tigers',
        label: 'Large rose',
        fullName: 'Two tigers — Large rose',
        defaultWriting: true,
        texture: './assets/textures/back-two-tigers-large-rose.png',
        proof: './assets/proofs/back-two-tigers-large-rose.png',
        textureWithoutWriting: './assets/textures/back-two-tigers-large-rose-without-writing.png',
        proofWithoutWriting: './assets/proofs/back-two-tigers-large-rose-without-writing.png',
      },
    ],
  },
  {
    id: 'vinyl',
    label: 'Vinyl',
    items: [
      {
        id: 'vinyl-deep-red',
        group: 'Vinyl',
        label: 'Deep red',
        fullName: 'Vinyl — Deep red',
        defaultWriting: false,
        texture: './assets/textures/back-vinyl-deep-red.png',
        proof: './assets/proofs/back-vinyl-deep-red.png',
        textureWithWriting: './assets/textures/back-vinyl-deep-red-with-writing.png',
        proofWithWriting: './assets/proofs/back-vinyl-deep-red-with-writing.png',
      },
      {
        id: 'vinyl-black-red-centre',
        group: 'Vinyl',
        label: 'Black with red centre',
        fullName: 'Vinyl — Black with red centre',
        defaultWriting: false,
        texture: './assets/textures/back-vinyl-black-red-centre.png',
        proof: './assets/proofs/back-vinyl-black-red-centre.png',
        textureWithWriting: './assets/textures/back-vinyl-black-red-centre-with-writing.png',
        proofWithWriting: './assets/proofs/back-vinyl-black-red-centre-with-writing.png',
      },
    ],
  },
  {
    id: 'illustration',
    label: 'Illustration',
    items: [
      {
        id: 'angel-and-v',
        group: 'Illustration',
        label: 'Angel and V',
        fullName: 'Angel and V',
        defaultWriting: false,
        texture: './assets/textures/back-angel-and-v.png',
        proof: './assets/proofs/back-angel-and-v.png',
        textureWithWriting: './assets/textures/back-angel-and-v-with-writing.png',
        proofWithWriting: './assets/proofs/back-angel-and-v-with-writing.png',
      },
    ],
  },
];

export const ALL_VARIANTS = VARIANT_GROUPS.flatMap((g) => g.items);
export const DEFAULT_VARIANT_ID = 'one-tiger-diagonal';

export function getVariantById(variantOrId) {
  if (variantOrId && typeof variantOrId === 'object' && variantOrId.id) {
    return variantOrId;
  }
  return ALL_VARIANTS.find((v) => v.id === variantOrId) || ALL_VARIANTS[0];
}

export function getVariantTexture(variantOrId, writingOn) {
  const v = getVariantById(variantOrId);
  const useWriting = typeof writingOn === 'boolean' ? writingOn : v.defaultWriting;
  if (useWriting === v.defaultWriting) return v.texture;
  return useWriting
    ? (v.textureWithWriting || `./assets/textures/back-${v.id}-with-writing.png`)
    : (v.textureWithoutWriting || `./assets/textures/back-${v.id}-without-writing.png`);
}

export function getVariantProof(variantOrId, writingOn) {
  const v = getVariantById(variantOrId);
  const useWriting = typeof writingOn === 'boolean' ? writingOn : v.defaultWriting;
  if (useWriting === v.defaultWriting) return v.proof;
  return useWriting
    ? (v.proofWithWriting || `./assets/proofs/back-${v.id}-with-writing.png`)
    : (v.proofWithoutWriting || `./assets/proofs/back-${v.id}-without-writing.png`);
}

export function formatWritingState(writingOn) {
  return writingOn ? 'Writing on' : 'Writing off';
}

export function makeNoteKey(variantId, writingOn) {
  if (variantId === FRONT_SPEC.id) return FRONT_SPEC.id;
  const v = getVariantById(variantId);
  const useWriting = typeof writingOn === 'boolean' ? writingOn : v.defaultWriting;
  return `${v.id}:writing-${useWriting ? 'on' : 'off'}`;
}

export function parseNoteKey(key) {
  if (key === FRONT_SPEC.id) {
    return { isFront: true, variantId: FRONT_SPEC.id, writingOn: null };
  }
  const match = typeof key === 'string' && key.match(/^(.+):writing-(on|off)$/);
  if (match) {
    const v = ALL_VARIANTS.find((item) => item.id === match[1]);
    if (v) {
      return { isFront: false, variantId: v.id, writingOn: match[2] === 'on' };
    }
  }
  const legacy = ALL_VARIANTS.find((item) => item.id === key);
  if (legacy) {
    return { isFront: false, variantId: legacy.id, writingOn: legacy.defaultWriting };
  }
  return null;
}
