import { expect, test } from '@playwright/test';
test('homepage presents a high-level overview and Contact Us entry',async({page})=>{
 await page.goto('/');
 await expect(page.getByRole('heading',{level:1})).toContainText('Built Around You.');
 await expect(page.locator('.pi-website-banner')).toHaveCount(5);
 await expect(page.locator('.pi-website-banner img')).toHaveCount(5);
 const pathways=page.getByRole('navigation',{name:'Common starting points'});
 await expect(pathways.getByRole('link')).toHaveCount(3);
 await expect(pathways.getByRole('link',{name:/I manage a rental/})).toHaveAttribute('href','/residential');
 await expect(page.locator('#home-subscriptions .pi-subscription-tile img')).toHaveCount(2);
 await expect(page.locator('.mkt-final-cta').getByRole('link',{name:'Contact ProInspect'})).toHaveAttribute('href','/contact');
 await expect(page.locator('#home-residential').getByRole('link',{name:'Explore Residential',exact:false})).toHaveAttribute('href','/residential');
});
test('public header and footer expose the rebuild navigation at desktop width',async({page})=>{
 await page.setViewportSize({width:1600,height:900});
 await page.goto('/');
 const nav=page.getByRole('navigation',{name:'Primary navigation'});
 for(const label of ['Residential','Commercial','Co-Spaces','Maintenance','Construction','Leasing','Managed Solutions'])
  await expect(nav.getByRole('link',{name:label,exact:true})).toBeVisible();
 await expect(nav.getByRole('link',{name:'Contact Us'})).toHaveAttribute('href','/contact');
 await expect(page.locator('.mkt-site-header a[href="/book"]')).toHaveCount(0);
 await expect(page.locator('.mkt-header-actions > a[href="/contact"]')).toHaveCount(0);
 const footer=page.getByRole('navigation',{name:'Footer navigation'});
 await expect(footer.getByRole('link')).toHaveText(['Privacy','Terms','Help Centre','Contact Us','Admin Portal']);
 for(const [name,href] of [['Privacy','/privacy'],['Terms','/terms'],['Help Centre','/help-centre'],['Contact Us','/contact'],['Admin Portal','/w/staff/operations']])
  await expect(footer.getByRole('link',{name,exact:true})).toHaveAttribute('href',href);
 await expect(page.locator('.mkt-footer-bottom a')).toHaveCount(0);
});
test('mobile header contains all destinations without horizontal overflow',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 await expect(page.locator('.marketing-menu summary')).toBeVisible();
 await page.locator('.marketing-menu summary').click();
 const menu=page.getByRole('navigation',{name:'Mobile site navigation'});
 for(const name of ['Residential','Commercial','Co-Spaces','Maintenance','Construction','Leasing','Managed Solutions'])
  await expect(menu.getByRole('link',{name,exact:true})).toBeVisible();
 await expect(menu.getByRole('link',{name:'Book Now'})).toHaveCount(0);
 await expect(menu.getByRole('link',{name:'Contact Us'})).toHaveAttribute('href','/contact');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);
 await menu.getByRole('link',{name:'Residential'}).click();
 await expect(page).toHaveURL(/\/residential$/);
});
