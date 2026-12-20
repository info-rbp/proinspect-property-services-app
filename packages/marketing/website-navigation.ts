/** Standalone marketing release only. Retain archived source register and operational policy. */
import { isLaunchArchivedPath, V2_LAUNCH_SECONDARY } from './public-sitemap-v2.ts';
import { PRIMARY_NAVIGATION, activePrimaryCategory } from './public-navigation.ts';
export { PRIMARY_NAVIGATION, activePrimaryCategory };
export const WEBSITE_PRIMARY = PRIMARY_NAVIGATION;
const PRIMARY_EDITORIAL_PATHS = new Set(['/commercial', '/construction', '/co-spaces', '/managed-solutions']);
export const WEBSITE_SUBSCRIPTION_ROUTES=['/subscriptions','/subscriptions/residential-outsourced','/subscriptions/co-living','/subscriptions/roomshare','/subscriptions/compare','/subscriptions/calculator'] as const;
export const ROOMSHARE_TOPICS=[
 ['how-it-works','How RoomShare Works'],['eligibility','Eligibility and Household Suitability'],['boarding-and-lodging','Boarding and Lodging'],['preparing-your-home','Preparing Your Home'],['resident-placement','Finding the Right Resident'],['homeowner-responsibilities','Homeowner Responsibilities'],['inclusions','Service Inclusions'],['pricing','Pricing and Potential Income'],['faqs','Frequently Asked Questions'],['get-started','Get Started'],
] as const;
export const WEBSITE_ROOMSHARE_ROUTES=['/roomshare',...ROOMSHARE_TOPICS.map(([slug])=>'/roomshare/'+slug)];
export const WEBSITE_NEW_ROUTES=[...WEBSITE_SUBSCRIPTION_ROUTES,...WEBSITE_ROOMSHARE_ROUTES];
export function isWebsiteArchivedPath(pathname:string):boolean {
 let path:string;
 try{path=decodeURIComponent(pathname).replace(/\.data$/,'').replace(/\/+$/,'')||'/';}catch{return true;}
 if(PRIMARY_EDITORIAL_PATHS.has(path))return false;
 if(WEBSITE_NEW_ROUTES.some(p=>p===path))return false;
 if(path==='/roomshare'||path.startsWith('/roomshare/'))return true;
 return isLaunchArchivedPath(pathname);
}
export const WEBSITE_SECONDARY:Record<string,readonly {label:string;href:string}[]> = {
 ...V2_LAUNCH_SECONDARY,
 '/co-living':[{label:'Overview',href:'/co-living'},{label:'How it works',href:'/co-living/how-it-works'},{label:'Property setup',href:'/co-living/property-setup'},{label:'Management inclusions',href:'/co-living/inclusions'},{label:'Pricing and owner returns',href:'/co-living/pricing'},{label:'Example property',href:'/co-living/example-property'},{label:'Request an assessment',href:'/contact?topic=co-living'}],
 '/roomshare':ROOMSHARE_TOPICS.map(([slug,label])=>({label,href:'/roomshare/'+slug})),
 '/leasing':[{label:'Available accommodation',href:'/leasing#available-properties'},{label:'Residential rentals',href:'/leasing?type=residential#available-properties'},{label:'Co-Living rooms',href:'/leasing?type=co-living#available-properties'},{label:'RoomShare accommodation information',href:'/leasing#roomshare-accommodation'},{label:'Tenant and resident support',href:'/tenants'},{label:'Resume an application',href:'/rental-application/recover'}],
 '/subscriptions':[{label:'Residential Outsourced',href:'/subscriptions/residential-outsourced'},{label:'Co-Living Subscription',href:'/subscriptions/co-living'},{label:'RoomShare Subscription',href:'/subscriptions/roomshare'},{label:'Compare plans',href:'/subscriptions/compare'},{label:'Pricing calculator',href:'/subscriptions/calculator'},{label:'Subscription terms',href:'/subscription-terms'}],
};
export function activeWebsiteCategory(pathname:string):string|undefined {
 const p=pathname.replace(/\/+$/,'')||'/';
 if(p==='/')return '/';
 return activePrimaryCategory(p);
}
