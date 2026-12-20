-- Starting content. Prices, contact details, statistics and payment details are left empty on
-- purpose: the owner fills them in from Admin → Website Settings / Products. Nothing here is a
-- claim about the business.

insert into public.product_categories (name, slug, description, sort_order) values
  ('Signage & Lettering', 'signage-lettering', 'Signs, letters and lit signage for storefronts and buildings.', 1),
  ('Acrylic Products', 'acrylic-products', 'Laser-cut and fabricated acrylic pieces.', 2),
  ('Printing & Promotional', 'printing-promotional', 'Stickers, prints and branded items.', 3)
on conflict (slug) do nothing;

with c as (select id, slug from public.product_categories)
insert into public.products (category_id, name, slug, description, uses, customization, featured, sort_order)
select c.id, p.name, p.slug, p.description, p.uses, p.customization::jsonb, p.featured, p.sort_order
from (values
  ('signage-lettering', '3D Lettering / Raised Letters', '3d-lettering', 'Dimensional letters cut to your logo or business name, mounted on walls, facades or reception areas.', 'Storefronts, building names, lobbies and offices.', '[{"label":"Material","value":"Acrylic, PVC, stainless steel or aluminum"},{"label":"Size","value":"Made to your measurements"},{"label":"Lighting","value":"Unlit, front-lit or back-lit"},{"label":"Mounting","value":"Flush, standoffs or backing panel"}]', true, 1),
  ('signage-lettering', 'Neon Box', 'neon-box', 'A lightbox sign with a printed or cut face that glows evenly at night.', 'Shops, cafes, restaurants and events.', '[{"label":"Size","value":"Made to your measurements"},{"label":"Shape","value":"Rectangle, round or custom cut"},{"label":"Sides","value":"Single or double sided"}]', false, 2),
  ('signage-lettering', 'LED Signage', 'led-signage', 'Illuminated signs using LED modules or LED neon flex.', 'Storefronts, bars, events and photo walls.', '[{"label":"Type","value":"LED module, LED neon flex or channel letters"},{"label":"Color","value":"Matched to your brand"},{"label":"Size","value":"Made to your measurements"}]', true, 3),
  ('signage-lettering', 'Stainless Steel Letters', 'stainless-steel-letters', 'Metal letters with a mirror, brushed or gold finish.', 'Building names, offices, hotels and clinics.', '[{"label":"Finish","value":"Mirror, brushed, gold or black"},{"label":"Mounting","value":"Flush or standoffs"}]', false, 4),
  ('signage-lettering', 'Custom Signboard', 'custom-signboard', 'Flat signboards for outdoor or indoor use, printed or cut to your design.', 'Shop fronts, directional and safety signs.', '[{"label":"Board","value":"Acrylic, PVC or aluminum composite"},{"label":"Print","value":"Full color or cut vinyl"}]', false, 5),
  ('acrylic-products', 'Acrylic Custom', 'acrylic-custom', 'Laser-cut acrylic pieces made to your design.', 'Branding, decor, gifts and displays.', '[{"label":"Thickness","value":"Thin sheet to thick block"},{"label":"Finish","value":"Clear, frosted, colored or mirror"}]', false, 6),
  ('acrylic-products', 'Acrylic Nameplate', 'acrylic-nameplate', 'Nameplates for desks, doors and walls, engraved or printed.', 'Offices, schools and clinics.', '[{"label":"Finish","value":"Engraved, printed or 3D letters"},{"label":"Mount","value":"Desk stand, door or standoffs"}]', true, 7),
  ('acrylic-products', '3D Acrylic Letters', '3d-acrylic-letters', 'Thick acrylic letters with polished edges for indoor walls.', 'Reception walls, events and photo backdrops.', '[{"label":"Color","value":"Matched to your brand"},{"label":"Mounting","value":"Flush or standoffs"}]', false, 8),
  ('acrylic-products', 'Acrylic Plaques', 'acrylic-plaques', 'Plaques for awards, recognition and dedications.', 'Awards and recognition.', '[{"label":"Text","value":"Engraved or printed"},{"label":"Base","value":"Wall-mounted or with stand"}]', false, 9),
  ('acrylic-products', 'Acrylic Displays', 'acrylic-displays', 'Stands, holders and organizers for counters and shelves.', 'Retail counters, menus and product displays.', '[{"label":"Type","value":"Menu stand, brochure holder, product riser"}]', false, 10),
  ('acrylic-products', 'Custom Acrylic Boxes', 'custom-acrylic-boxes', 'Acrylic boxes and cases for display, storage or gifting.', 'Product display, donation boxes and gift boxes.', '[{"label":"Lid","value":"Removable, hinged or locked"}]', false, 11),
  ('printing-promotional', 'Sticker & Printing', 'sticker-printing', 'Stickers, labels, tarpaulins and large-format prints.', 'Labels, events, signage and promos.', '[{"label":"Material","value":"Vinyl, sticker paper or tarpaulin"},{"label":"Cut","value":"Square, round or die-cut"}]', false, 12),
  ('printing-promotional', 'Promotional Materials', 'promotional-materials', 'Standees, banners and printed items to promote your business.', 'Launches, school events and trade fairs.', '[{"label":"Type","value":"Roll-up standee, banner, flyers"}]', false, 13),
  ('printing-promotional', 'Custom Merchandise', 'custom-merchandise', 'Branded items with your logo.', 'Corporate gifts, uniforms and souvenirs.', '[{"label":"Item","value":"Shirts, mugs, keychains and more"}]', false, 14),
  ('printing-promotional', 'Other / Custom Request', 'other-custom-request', 'Have something else in mind? Tell us and we will see if we can make it.', 'Anything signage or fabrication related.', '[]', false, 15)
) as p(cat, name, slug, description, uses, customization, featured, sort_order)
join c on c.slug = p.cat
on conflict (slug) do nothing;

insert into public.article_categories (name, slug) values
  ('Guides', 'guides'), ('Materials', 'materials'), ('Shop news', 'shop-news'), ('Projects', 'projects')
on conflict (slug) do nothing;

insert into public.website_settings (setting_key, setting_value) values
  ('business_name', '"AJZ Signages Making Services"'),
  ('tagline', '"Custom Acrylic & Signage Solutions."'),
  ('logo_url', 'null'),
  ('address', '"Agdao, Davao City, Davao Region, Philippines"'),
  ('phone', 'null'), ('email', 'null'), ('whatsapp', 'null'),
  ('messenger_url', 'null'), ('facebook_url', 'null'), ('instagram_url', 'null'),
  ('maps_url', 'null'), ('maps_embed_url', 'null'),
  ('shop_hours', 'null'), ('service_areas', 'null'), ('lead_time', 'null'), ('minimum_order', 'null'),
  ('down_payment_percent', 'null'),
  ('gcash', '{"name": null, "number": null, "qr_url": null}'),
  ('maya', '{"name": null, "number": null, "qr_url": null}'),
  ('bank', '{"bank": null, "name": null, "number": null, "qr_url": null}'),
  ('stats', '{"years": null, "projects": null, "clients": null}'),
  ('hero', '{"title": "Custom signage, fabricated in Davao City.", "subtitle": "Acrylic fabrication, LED and neon signs, 3D lettering and printing for businesses, schools, organizations and events.", "image_url": null}'),
  ('about', '{"heading": "Premium Acrylic & Custom Signage Solutions for Your Business", "text": "AJZ Signages Making Services provides customized signage solutions, including acrylic fabrication, LED signage, neon signs, 3D lettering, printing, and promotional materials for businesses, schools, organizations, and events.", "image_url": null}'),
  ('seo', '{"title": "AJZ Signages | Custom Signage & Acrylic in Davao City", "description": "Custom acrylic fabrication, LED and neon signs, 3D lettering and printing in Agdao, Davao City. Request a quotation online.", "google_business_url": null}'),
  ('privacy_contact', 'null'),
  ('privacy_retention', 'null')
on conflict (setting_key) do nothing;
