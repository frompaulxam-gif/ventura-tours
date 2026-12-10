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
        texture: './assets/textures/back-one-tiger-diagonal.png',
        proof: './assets/proofs/back-one-tiger-diagonal.png',
      },
      {
        id: 'one-tiger-curled',
        group: 'One tiger',
        label: 'Curled',
        fullName: 'One tiger — Curled',
        texture: './assets/textures/back-one-tiger-curled.png',
        proof: './assets/proofs/back-one-tiger-curled.png',
      },
      {
        id: 'one-tiger-large-rose',
        group: 'One tiger',
        label: 'Large rose',
        fullName: 'One tiger — Large rose',
        texture: './assets/textures/back-one-tiger-large-rose.png',
        proof: './assets/proofs/back-one-tiger-large-rose.png',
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
        texture: './assets/textures/back-two-tigers-diagonal.png',
        proof: './assets/proofs/back-two-tigers-diagonal.png',
      },
      {
        id: 'two-tigers-curled',
        group: 'Two tigers',
        label: 'Curled',
        fullName: 'Two tigers — Curled',
        texture: './assets/textures/back-two-tigers-curled.png',
        proof: './assets/proofs/back-two-tigers-curled.png',
      },
      {
        id: 'two-tigers-large-rose',
        group: 'Two tigers',
        label: 'Large rose',
        fullName: 'Two tigers — Large rose',
        texture: './assets/textures/back-two-tigers-large-rose.png',
        proof: './assets/proofs/back-two-tigers-large-rose.png',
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
        texture: './assets/textures/back-vinyl-deep-red.png',
        proof: './assets/proofs/back-vinyl-deep-red.png',
      },
      {
        id: 'vinyl-black-red-centre',
        group: 'Vinyl',
        label: 'Black with red centre',
        fullName: 'Vinyl — Black with red centre',
        texture: './assets/textures/back-vinyl-black-red-centre.png',
        proof: './assets/proofs/back-vinyl-black-red-centre.png',
      },
    ],
  },
];

export const ALL_VARIANTS = VARIANT_GROUPS.flatMap((g) => g.items);
export const DEFAULT_VARIANT_ID = 'one-tiger-diagonal';
