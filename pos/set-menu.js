'use strict';

/*
 * Set menus transcribed from the two supplied photographs.  They stay in the
 * same catalogue as the à-la-carte menu so they can be searched, edited and
 * included in the normal itemised bill.
 */
const SET_MENU_PRODUCTS=[
  {
    id:'SM-LUNCH',section:'Set menus',name:'Lunch Deal',group:'Food',
    description:'2 courses or 3 courses, including a soft drink.',
    source_photo:'IMG_3323.HEIC',
    variants:[
      {option:'2 courses',price_pence:1595,sku:'SM-LUNCH-2C'},
      {option:'3 courses',price_pence:1995,sku:'SM-LUNCH-3C'}
    ],
    setMenu:{kind:'lunch',serviceExempt:true}
  },
  {
    id:'SM-LUNCH-EXTRA',section:'Set menus',name:'Lunch extra',group:'Food',
    description:'One lunch supplement, such as extra beef or chicken.',
    serviceExempt:true,
    variants:[{option:'Per portion',price_pence:200,sku:'SM-LUNCH-EXTRA-01'}]
  },
  {
    id:'SM-EARLY',section:'Set menus',name:'Early Bird',group:'Food',
    description:'Starter + main course + side. Dine-in, Sunday–Thursday, 5pm–6:30pm.',
    source_photo:'IMG_3324.HEIC',
    variants:[{option:'Standard',price_pence:1800,sku:'SM-EARLY-SET'}],
    setMenu:{kind:'early',serviceExempt:false}
  }
];
for(const product of SET_MENU_PRODUCTS)if(!MENU.some(item=>item.id===product.id))MENU.push(product);
