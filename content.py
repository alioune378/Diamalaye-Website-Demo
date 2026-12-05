"""All site content in one place, so copy can be edited without touching templates.

Guardrails (from the master prompt): no invented reviews, licences, insurance, warranties,
free-estimate promises, prices, timelines, project counts or project locations.
Anything unconfirmed lives in LAUNCH_CHECKLIST.md, never in public copy."""

BUSINESS = {
    'brand': 'Diamalaye Home Remodeling',
    'short': 'Diamalaye',
    'legal': 'Diamalaye Construction LLC',
    'phone_display': '(614) 805-3345',
    'phone_e164': '+16148053345',
    'email': 'Medouneane34@gmail.com',
    'owner_name': 'Medoune',   # first name only until his full name is confirmed
    'founded': '2020',
    'experience': '18 years of hands-on experience',
    'coverage': ['Columbus (east, north and west sides)', 'Franklin County', 'Nearby suburbs from Dublin to Pickerington'],
    'suburbs': ['Dublin', 'Hilliard', 'Powell', 'Westerville', 'Worthington', 'Gahanna', 'New Albany', 'Reynoldsburg', 'Pickerington', 'Canal Winchester', 'Grove City'],
    'coverage_line': 'Columbus, Franklin County and nearby suburbs, Ohio',
}

# ZIP codes the quick checker treats as "in our usual service area": Columbus, Franklin County
# suburbs and Powell. Anything else gets "include your ZIP and we'll confirm", never a flat no.
# Owner to confirm this list before launch (LAUNCH_CHECKLIST).
SERVICE_ZIPS = sorted(set(
    [f'432{n:02d}' for n in range(1, 41)] +          # Columbus 43201–43240
    ['43002', '43004', '43016', '43017', '43026', '43054', '43065', '43068', '43081', '43085',
     '43109', '43110', '43119', '43123', '43125', '43137', '43082', '43147']))

NAV = [
    ('Services', 'services/'),
    ('Projects', 'projects/'),
    ('About', 'about/'),
    ('Service Areas', 'service-areas/'),
]

# ---------------------------------------------------------------- media helpers
# key -> (image key in media.json, alt text, stage)  stage: finished | in-progress | near-completion | before
P = {
    'kitchen_after': ('kitchen/kitchen-remodel-after', 'White kitchen cabinetry with a center island and dark wood-look flooring', 'after'),
    'kitchen_finished': ('kitchen/kitchen-remodel-finished', 'Finished kitchen with white shaker cabinets, marble-look countertops, a center island and a reclaimed-wood accent wall', 'finished'),
    'kitchen_before': ('kitchen/kitchen-remodel-before', 'Kitchen with natural wood cabinets and dark tile backsplash before renovation', 'before'),
    'shower_niche': ('bathroom/tiled-shower-and-niche', 'Marble-look shower tile with a recessed niche above a white shower base', 'finished'),
    'shower_alt': ('bathroom/tiled-shower-alternate-view', 'Marble-look shower wall tile with a recessed mosaic niche and handheld shower fixture', 'finished'),
    'shower_backer': ('bathroom/shower-backer-board-preparation', 'Craftsperson preparing cement backer board on a shower wall', 'in-progress'),
    'tub_framing': ('bathroom/tub-wall-exposed-framing', 'Exposed wall framing and supply pipes beside a bathtub during renovation', 'in-progress'),
    'tub_insulation': ('bathroom/tub-wall-exposed-insulation', 'Foil-faced insulation exposed above a bathtub during renovation', 'in-progress'),
    'tub_handling': ('bathroom/tub-surround-panel-handling', 'Craftsperson handling a white bathtub surround panel', 'in-progress'),
    'tub_positioning': ('bathroom/tub-surround-panel-positioning', 'Craftsperson positioning a white surround panel against the bathtub wall', 'in-progress'),
    'tub_work': ('bathroom/tub-surround-work', 'Craftsperson working inside a bathtub fitted with a white surround', 'in-progress'),
    'vanity_double': ('bathroom/double-vanity-and-mirror', 'White double vanity with gold-tone faucets and a framed mirror', 'finished'),
    'vanity_faucet': ('bathroom/vanity-faucet-installation', 'Craftsperson fitting a gold-tone faucet to a white vanity top', 'in-progress'),
    'media_complete': ('media-wall/media-wall-near-completion', 'Custom TV wall with marble-look panels, dark vertical slats and an illuminated floating cabinet', 'near-completion'),
    'media_backing': ('media-wall/media-wall-backing-installation', 'Craftsperson installing plywood backing for a custom media wall', 'in-progress'),
    'media_panels': ('media-wall/media-wall-panel-installation', 'Craftsperson installing marble-look panels between dark vertical slats', 'in-progress'),
    'media_finishing': ('media-wall/media-wall-finishing-work', 'Craftsperson finishing work beneath a mounted television and illuminated cabinetry', 'in-progress'),
    'basement_wide': ('basement-flooring/basement-flooring-wide-view', 'Wide basement room with light wood-look flooring and a bar area', 'finished'),
    'basement_reverse': ('basement-flooring/basement-flooring-reverse-view', 'Basement room with wood-look flooring, suspended ceiling and bar cabinetry', 'finished'),
    'basement_hall': ('basement-flooring/basement-hallway-flooring', 'Basement hallway with light wood-look flooring and white baseboards', 'finished'),
    'basement_bar': ('basement-flooring/basement-wet-bar-and-flooring', 'Light wood-look flooring and white baseboards beside wood bar cabinetry', 'finished'),
    'molding': ('custom-carpentry/geometric-wall-molding-installation', 'Craftsperson fitting geometric decorative molding to a wall', 'in-progress'),
    'framing_detail': ('framing/metal-framing-work-detail', 'Craftsperson working on overhead metal framing from a ladder', 'in-progress'),
    'framing_install': ('framing/metal-stud-framing-installation', 'Metal framing work high in a large interior space', 'in-progress'),
    'bo_finished': ('interior-renovation/interior-renovation-finished-open-space', 'Finished open interior with light wood-look flooring, white walls, a suspended ceiling and globe pendant lights', 'finished'),
    'bo_ceiling': ('interior-renovation/interior-renovation-ceiling-grid-installation', 'Craftsperson on a ladder setting suspended ceiling tiles into a new grid', 'in-progress'),
    'bo_ceiling2': ('interior-renovation/interior-renovation-ceiling-tile-fitting', 'Craftsperson fitting a ceiling tile beside exposed wiring above the grid', 'in-progress'),
    'bo_drywall': ('interior-renovation/interior-renovation-drywall-hanging', 'Craftsperson aligning a drywall sheet on metal stud framing', 'in-progress'),
    'bo_drywall2': ('interior-renovation/interior-renovation-drywall-fitting', 'Craftsperson pressing a drywall sheet into place along a new wall', 'in-progress'),
    'bo_studs': ('interior-renovation/interior-renovation-stud-wall-framing', 'New metal stud partition wall framed across an open room', 'in-progress'),
    'bo_track': ('interior-renovation/interior-renovation-floor-track-layout', 'Craftsperson fastening metal floor track to lay out a new partition wall', 'in-progress'),
    'fluted_adhesive': ('fluted-wall/fluted-wall-panel-adhesive', 'Craftsperson applying adhesive to a gold fluted wall panel beside a partly paneled wall', 'in-progress'),
    'plank_install': ('plank-flooring/plank-flooring-installation', 'Craftsperson fitting light wood-look plank flooring over a wood subfloor beside a picture-frame molding wall', 'in-progress'),
    'sr_demo': ('shower-remodel/shower-remodel-01-demolition', 'Bathtub alcove during demolition, with old tile and backer board torn out', 'in-progress'),
    'sr_framing': ('shower-remodel/shower-remodel-02-open-framing', 'Bathtub alcove opened to the wall framing, with the old shower valve and window framing exposed', 'in-progress'),
    'sr_base': ('shower-remodel/shower-remodel-03-shower-base', 'Craftsperson fastening a new shower base in place of the removed bathtub', 'in-progress'),
    'sr_tile': ('shower-remodel/shower-remodel-05-wall-tile-setting', 'Craftsperson setting large-format wall tile with leveling clips around the window', 'in-progress'),
    'sr_grout': ('shower-remodel/shower-remodel-06-grout-cleanup', 'Craftsperson cleaning dark grout haze from newly set shower wall tile', 'in-progress'),
    'sr_fixtures': ('shower-remodel/shower-remodel-08-toilet-and-vanity', 'Craftsperson setting a new toilet beside a new wood-look vanity with a black faucet', 'in-progress'),
    'sr_head': ('shower-remodel/shower-remodel-10-shower-head', 'Craftsperson fitting a black shower head above the finished tile wall', 'near-completion'),
    'sr_door': ('shower-remodel/shower-remodel-12-glass-door', 'Craftsperson installing a black-framed sliding glass shower door handle', 'near-completion'),
    'pb_walls': ('panel-bathroom/panel-bathroom-black-gold-walls', 'Black marble-look wall panels with gold and white veining beneath a modern light fixture', 'finished'),
    'pb_install': ('panel-bathroom/panel-bathroom-panel-installation', 'Craftspeople installing black marble-look wall panels from a ladder', 'in-progress'),
    'basement_bar_wide': ('basement-flooring/basement-bar-and-ceiling-view', 'Finished basement room with light wood-look flooring, a suspended ceiling, a wood bar and a recessed wall cabinet', 'finished'),
    'gv_opened': ('gray-vanity/gray-vanity-01-opened-wall', 'Craftspeople working at a bathroom wall opened behind the old vanity', 'in-progress'),
    'gv_rough': ('gray-vanity/gray-vanity-02-rough-in', 'Bathroom wall opened to the studs behind the vanity location', 'in-progress'),
    'gv_rough2': ('gray-vanity/gray-vanity-03-rough-in-detail', 'Close view of the opened vanity wall between wood studs', 'in-progress'),
    'gv_patched': ('gray-vanity/gray-vanity-04-wall-patched', 'Vanity wall closed up and patched, ready for finishing', 'in-progress'),
    'gv_mud': ('gray-vanity/gray-vanity-05-drywall-finishing', 'Craftsperson applying joint compound to the patched vanity wall', 'in-progress'),
    'gv_finished': ('gray-vanity/gray-vanity-06-finished', 'Gray shaker double vanity with a white marble-look top, black faucets, a wide mirror and a six-light fixture', 'finished'),
    'gv_detail': ('gray-vanity/gray-vanity-07-finished-detail', 'Gray double vanity with drawers, brushed-nickel knobs and black faucets', 'finished'),
    'bf_furring': ('basement-framing/basement-framing-01-block-wall-furring', 'Craftsperson fastening wood framing along a concrete block wall beside a rolling scaffold', 'in-progress'),
    'bf_furring2': ('basement-framing/basement-framing-02-furring-detail', 'Craftsperson fastening a stud to a concrete block wall', 'in-progress'),
    'bf_insulation': ('basement-framing/basement-framing-03-insulation', 'Craftsperson fitting batt insulation between new wall studs', 'in-progress'),
    'bf_insulation2': ('basement-framing/basement-framing-04-insulation-detail', 'Craftsperson stapling batt insulation into a framed wall', 'in-progress'),
    'gar_drywall': ('garage/garage-01-drywall-hanging', 'Craftsperson hanging drywall over open wall framing in a garage', 'in-progress'),
    'gar_floor': ('garage/garage-02-epoxy-floor', 'Garage with freshly painted walls and a gray flake-finish floor coating', 'finished'),
    'gar_floor2': ('garage/garage-03-epoxy-floor-detail', 'Close view of a gray garage floor coating with white, black and blue flakes', 'finished'),
    'cab_upper': ('cabinet-install/cabinet-install-01-upper-cabinets', 'Craftsperson fastening an oak upper cabinet beneath a vaulted ceiling', 'in-progress'),
    'cab_level': ('cabinet-install/cabinet-install-02-leveling', 'Craftsperson securing an upper cabinet above a run of new base cabinets', 'in-progress'),
    'cab_run': ('cabinet-install/cabinet-install-03-wall-run', 'Row of new oak upper cabinets installed along a kitchen wall', 'in-progress'),
    'owner': ('owner/owner-installing-flooring', 'Medoune, owner of Diamalaye Home Remodeling, installing wood-look plank flooring beside a picture-frame molding wall', 'in-progress'),
}

# key -> (file stem, accessible description, short project title shown under the thumbnail)
V = {
    'bo_walk': ('interior-renovation-walkthrough', 'Walkthrough of the finished interior renovation', 'Interior renovation walkthrough'),
    'sr_door_walk': ('shower-remodel-glass-door', 'Installing the sliding glass shower door', 'Tub-to-shower remodel: glass door'),
    'pb_walk': ('panel-bathroom-walkthrough', 'Walkthrough of a bathroom finished in black and gold marble-look wall panels', 'Black marble-look panel bathroom'),
    'pb_install_walk': ('panel-bathroom-installation', 'Installing black marble-look wall panels', 'Installing marble-look wall panels'),
    'plank_walk': ('plank-flooring-walkthrough', 'Walkthrough of light wood-look plank flooring through a home', 'Wood-look plank flooring'),
    'fluted_walk': ('fluted-wall-walkthrough', 'Walkthrough of gold fluted wall panels installed below a painted wall', 'Gold fluted accent wainscot'),
    'basement_walk': ('basement-hallway-walkthrough', 'Walkthrough of a basement hallway and room with wood-look flooring', 'Basement flooring and finish'),
    'vanity_walk': ('bathroom-double-vanity-walkthrough', 'Bathroom walkthrough showing a double vanity and tiled shower', 'Double vanity and tiled shower'),
    'tub_walk': ('tub-surround-walkthrough', 'Walkthrough of a white bathtub surround', 'Bathtub surround walkthrough'),
    'bf_walk': ('basement-block-wall-framing', 'Framing new walls along concrete block walls', 'Block-wall framing'),
    'gar_coat_walk': ('garage-epoxy-floor-coating', 'Applying a floor coating across a garage slab', 'Garage floor coating'),
    'tub_wip': ('tub-surround-work-in-progress', 'Craftsperson working on a white bathtub surround', 'Bathtub surround installation'),
}

# Home page "Craftsmanship in Motion" gallery: one featured clip, then a curated grid.
VIDEO_FEATURED = ('vanity_walk', 'tiled-shower-with-niche')
VIDEO_GRID = ['sr_door_walk', 'pb_walk', 'gar_coat_walk', 'fluted_walk', 'bf_walk', 'basement_walk']

STAGE_LABEL = {'finished': 'Finished', 'in-progress': 'In progress', 'near-completion': 'Near completion',
               'before': 'Before', 'after': 'After', 'illustrative': 'Illustrative'}

# ---------------------------------------------------------------- services
SERVICES = [
    {
        'slug': 'kitchen-remodeling', 'name': 'Kitchen Remodeling', 'short': 'Kitchens',
        'title': 'Kitchen Remodeling Columbus, OH | Diamalaye',
        'desc': 'Kitchen remodeling in Columbus, Ohio: cabinetry, islands, flooring and paint from a local remodeler with 18 years of hands-on experience.',
        'h1': 'Kitchen Remodeling in Columbus, Ohio',
        'card': 'Cabinetry, islands, flooring and finishes for a kitchen that works the way you live.',
        'hero': 'kitchen_finished',
        'lead': 'The kitchen is where most homes are tested every day. We help Columbus homeowners turn tired, dark or awkward kitchens into bright, practical rooms, starting with a clear conversation about how you cook, gather and store.',
        'scope': ['Kitchen cabinet installation and updates', 'Island additions and layout refinements', 'Flooring replacement through the kitchen and adjoining rooms', 'Interior painting and trim', 'Finishing details that tie the room together'],
        'benefits': [('Brighter, calmer space', 'Lighter cabinetry and continuous flooring can make a kitchen feel larger without moving a single wall.'),
                     ('Built around your routine', 'We talk through storage, work areas and traffic flow before anything is ordered.'),
                     ('One team, one conversation', 'Cabinetry, flooring and paint are coordinated together instead of as separate jobs.')],
        'gallery': ['kitchen_finished', 'kitchen_before', 'kitchen_after', 'cab_upper', 'cab_level', 'cab_run'],
        'projects': ['white-kitchen-remodel', 'kitchen-cabinet-installation'],
        'faq': [('Can you update cabinets without changing the whole kitchen?', 'Often, yes. Tell us what you want to keep and what is not working. We will talk through options for your space before any estimate is prepared.'),
                ('Do you replace flooring as part of a kitchen remodel?', 'Flooring is one of the services we offer, so it can be planned together with cabinetry and paint. The right material depends on your home and budget, and we will discuss it with you.'),
                ('How do I get started?', 'Send a few photos and a short description through the estimate request form, or call (614) 805-3345.')],
        'related': ['flooring', 'interior-remodeling', 'custom-carpentry'],
    },
    {
        'slug': 'bathroom-remodeling', 'name': 'Bathroom Remodeling', 'short': 'Bathrooms',
        'title': 'Bathroom Remodeling Columbus, OH | Diamalaye',
        'desc': 'Bathroom remodeling in Columbus, Ohio: tiled showers, tub surrounds and vanity updates, done with care from wall preparation to finish.',
        'h1': 'Bathroom Remodeling in Columbus, Ohio',
        'card': 'Tiled showers, tub surrounds and vanity updates, with careful preparation behind the walls.',
        'hero': 'shower_niche',
        'lead': 'A good bathroom remodel is mostly what you never see: sound framing, proper backer board and careful fitting before the first tile goes up. Our photos show that work at every stage, from opened walls to finished showers.',
        'scope': ['Tub-to-shower conversions', 'Large-format tiled shower walls and recessed niches', 'Sliding glass shower doors', 'Bathtub surround replacement', 'Marble-look wall panels', 'Vanity and faucet installation', 'Shower wall preparation with cement backer board', 'Flooring, trim and paint to finish the room'],
        'benefits': [('Preparation you can trust', 'Walls are opened, checked and prepared properly before new surfaces are installed.'),
                     ('Practical details', 'Recessed niches and well-placed fixtures make a daily routine easier.'),
                     ('A clean, finished look', 'Tile, surrounds and vanities are fitted with attention to lines, edges and trim.')],
        'gallery': ['sr_framing', 'sr_tile', 'sr_door', 'shower_niche', 'shower_alt', 'pb_walls', 'tub_positioning', 'vanity_faucet', 'vanity_double'],
        'videos': ['vanity_walk', 'sr_door_walk', 'pb_walk'],
        'projects': ['tub-to-shower-bathroom-remodel', 'tiled-shower-with-niche', 'black-marble-look-panel-bathroom', 'bathtub-surround-replacement', 'gray-double-vanity-remodel', 'double-vanity-bathroom'],
        'faq': [('Can you turn my bathtub into a walk-in shower?', 'Tub-to-shower conversions are part of our bathroom work: our recent project took an old tub alcove down to the studs and rebuilt it as a tiled shower with a glass door. What your bathroom needs depends on its framing and plumbing, which we look at first.'),
                ('Can you replace a tub surround without a full remodel?', 'Yes, a surround can be a project on its own. We look at the condition of the wall behind it first, because that decides what preparation is needed.'),
                ('Can a shower include a built-in niche?', 'Recessed niches are a feature in our recent tiled shower work. Whether one fits your wall depends on its framing and plumbing, which we check during the scope conversation.'),
                ('What should I send with my estimate request?', 'A few photos of the current bathroom, rough measurements if you have them, and what you would like to change.')],
        'related': ['flooring', 'interior-remodeling', 'basement-finishing'],
    },
    {
        'slug': 'basement-finishing', 'name': 'Basement Finishing', 'short': 'Basements',
        'title': 'Basement Finishing Columbus, OH | Diamalaye',
        'desc': 'Basement finishing in Columbus, Ohio: framing, drywall, ceilings and flooring that turn lower levels into rooms your family will use.',
        'h1': 'Basement Finishing in Columbus, Ohio',
        'card': 'Framing, drywall, ceilings and flooring that turn a lower level into usable living space.',
        'hero': 'basement_bar_wide',
        'lead': 'Many Columbus-area homes have a basement that is used for storage and little else. Finishing it can add a family room, a bar area or a quiet office, using the space you already own.',
        'scope': ['Wall framing and drywall', 'Suspended and finished ceilings', 'Wood-look and other durable flooring', 'Baseboards, trim and paint', 'Bar and built-in areas'],
        'benefits': [('More room, same footprint', 'A finished lower level adds everyday living space without an addition.'),
                     ('Durable surfaces', 'We discuss flooring and finishes suited to below-grade rooms.'),
                     ('Finished from floor to ceiling', 'Framing, drywall, ceilings, flooring and trim handled as one project.')],
        'gallery': ['basement_bar_wide', 'basement_reverse', 'basement_wide', 'basement_hall', 'bf_furring', 'bf_insulation'],
        'videos': ['basement_walk', 'bf_walk'],
        'projects': ['basement-flooring-and-finish', 'block-wall-framing-and-insulation', 'interior-renovation'],
        'faq': [('What can a finished basement be used for?', 'Family rooms, bar areas, guest space and home offices are common choices. Tell us how you want to use the space and we will talk through what it needs.'),
                ('Do you install flooring in basements?', 'Yes. Our recent basement work shows light wood-look flooring with new baseboards, carried through rooms and hallways.'),
                ('Can you work around an existing bar or built-ins?', 'Often, yes. Existing features are part of the scope conversation before an estimate is prepared.')],
        'related': ['flooring', 'interior-remodeling', 'custom-carpentry'],
    },
    {
        'slug': 'custom-carpentry', 'name': 'Custom Carpentry & Accent Walls', 'short': 'Carpentry',
        'title': 'Custom Carpentry & Accent Walls Columbus, OH',
        'desc': 'Custom carpentry and accent walls in Columbus, Ohio: geometric wall molding, slat details and trim work fitted by hand.',
        'h1': 'Custom Carpentry & Accent Walls in Columbus, Ohio',
        'card': 'Geometric molding, slat details and trim that give a room its character.',
        'hero': 'molding',
        'lead': 'Accent walls and trim are where carpentry shows. Geometric molding, slat walls and clean trim lines need careful layout and patient fitting, piece by piece, so the pattern reads true across the whole wall.',
        'scope': ['Geometric and picture-frame wall molding', 'Fluted wainscot panels', 'Vertical slat accent details', 'Trim and baseboard work', 'Carpentry for custom media walls', 'Framing for built-in features'],
        'benefits': [('Character without clutter', 'A molding pattern adds depth to a plain wall and suits many styles of home.'),
                     ('Measured, then fitted', 'Patterns are laid out first so spacing stays even from corner to corner.'),
                     ('Ready for paint', 'Joints and edges are prepared so the finished wall looks like one piece.')],
        'gallery': ['molding', 'fluted_adhesive', 'media_panels', 'media_complete'],
        'videos': ['fluted_walk'],
        'projects': ['geometric-accent-wall', 'fluted-accent-wainscot', 'custom-tv-media-wall'],
        'faq': [('Which rooms suit an accent wall?', 'Living rooms, bedrooms, entries and stair walls are popular choices. Send a photo of the wall you have in mind.'),
                ('Can molding be painted to match my walls?', 'Yes. Molding is usually painted with the wall for a seamless look, or in a contrasting color for more emphasis.')],
        'related': ['media-walls', 'interior-remodeling', 'kitchen-remodeling'],
    },
    {
        'slug': 'media-walls', 'name': 'Custom TV Media Walls', 'short': 'Media walls',
        'title': 'Custom TV Media Walls Columbus, OH | Diamalaye',
        'desc': 'Custom TV media walls in Columbus, Ohio: plywood backing, marble-look panels, slat details and illuminated floating cabinetry.',
        'h1': 'Custom TV Media Walls in Columbus, Ohio',
        'card': 'Statement TV walls with panels, slats and floating cabinetry, built on solid backing.',
        'hero': 'media_complete',
        'lead': 'A media wall turns the television from a black rectangle into part of the room. Our recent media wall combines marble-look panels, dark vertical slats and an illuminated floating cabinet, built over solid plywood backing.',
        'scope': ['Plywood backing for TV mounting', 'Marble-look panel installation', 'Vertical slat details', 'Floating cabinet installation with accent lighting', 'Finishing and trim'],
        'benefits': [('Solid from the start', 'Backing is installed before panels, so the TV and cabinetry have a secure base.'),
                     ('A focal point', 'Contrasting panels and slats frame the screen and anchor the seating area.'),
                     ('Clean lines', 'Panels, slats and cabinetry are aligned so the wall reads as one design.')],
        'gallery': ['media_backing', 'media_panels', 'media_finishing', 'media_complete'],
        'projects': ['custom-tv-media-wall'],
        'faq': [('Can the TV be mounted on the media wall?', 'Yes. Backing installed behind the panels gives the TV a solid mounting surface.'),
                ('Can a media wall include lighting?', 'Our recent media wall includes an illuminated floating cabinet. Lighting options depend on your wall and the power available, and are part of the scope conversation.')],
        'related': ['custom-carpentry', 'interior-remodeling', 'flooring'],
    },
    {
        'slug': 'flooring', 'name': 'Flooring Installation', 'short': 'Flooring',
        'title': 'Flooring Installation Columbus, OH | Diamalaye',
        'desc': 'Flooring installation in Columbus, Ohio: wood-look flooring through kitchens, basements and open interiors, finished with new baseboards.',
        'h1': 'Flooring Installation in Columbus, Ohio',
        'card': 'Wood-look flooring carried cleanly through kitchens, basements and open rooms.',
        'hero': 'bo_finished',
        'lead': 'New flooring changes how a whole home feels. We install flooring through kitchens, basements, hallways and large open rooms, and finish the edges with new baseboards so the result looks complete.',
        'scope': ['Wood-look plank flooring installation', 'Subfloor checks before new flooring', 'Flooring through basements and hallways', 'Kitchen and open-plan flooring', 'New baseboards and trim', 'Flooring as part of a larger remodel'],
        'benefits': [('Continuous, open look', 'Running one floor through connected rooms makes a space feel larger.'),
                     ('Finished edges', 'Baseboards and transitions are part of the job, not an afterthought.'),
                     ('Planned with the remodel', 'When paired with kitchen or basement work, flooring is sequenced with the rest of the project.')],
        'gallery': ['plank_install', 'bo_finished', 'basement_hall', 'basement_wide', 'kitchen_after'],
        'videos': ['plank_walk', 'bo_walk'],
        'projects': ['wood-look-plank-flooring', 'interior-renovation', 'basement-flooring-and-finish', 'garage-drywall-and-floor-coating'],
        'faq': [('Which flooring is right for my home?', 'It depends on the room, moisture, traffic and budget. We discuss options with you before preparing an estimate.'),
                ('Do you replace baseboards too?', 'New baseboards are a regular part of our flooring work, as the basement and open interior projects show.')],
        'related': ['basement-finishing', 'kitchen-remodeling', 'interior-remodeling'],
    },
    {
        'slug': 'interior-remodeling', 'name': 'Interior Remodeling', 'short': 'Interiors',
        'title': 'Interior Remodeling Columbus, OH | Diamalaye',
        'desc': 'Interior remodeling in Columbus, Ohio: metal stud framing, drywall, suspended ceilings, painting and flooring for new walls and reworked rooms.',
        'h1': 'Interior Remodeling in Columbus, Ohio',
        'card': 'Framing, drywall, ceilings and paint to rework rooms and build new walls.',
        'hero': 'bo_studs',
        'lead': 'Some projects start by changing the room itself: a new wall, a reworked ceiling or a fresh layout. Our interior renovation work covers the full sequence, from laying out floor track to hanging drywall, setting ceiling grid, painting and flooring.',
        'scope': ['Metal stud framing and new partition walls', 'Drywall hanging and finishing', 'Suspended ceiling grid and tiles', 'Interior painting', 'Flooring and trim to finish'],
        'benefits': [('Laid out precisely', 'New walls start with careful layout, so everything that follows lines up.'),
                     ('The full sequence', 'Framing, drywall, ceilings, paint and floors can be handled by one team.'),
                     ('Ready to use', 'Rooms are finished to the point where they are ready to furnish.')],
        'gallery': ['bo_track', 'bo_studs', 'bo_drywall', 'bo_ceiling', 'bo_finished', 'framing_detail'],
        'videos': ['bo_walk'],
        'projects': ['interior-renovation', 'garage-drywall-and-floor-coating', 'overhead-metal-framing'],
        'faq': [('Can you add a wall to divide a room?', 'Yes. Our interior renovation case study documents new metal stud walls, from floor track to finished drywall.'),
                ('Do you paint as part of interior work?', 'Painting is one of our services and can be included with framing, drywall and flooring work.')],
        'related': ['basement-finishing', 'flooring', 'custom-carpentry'],
    },
]
SERVICE_BY_SLUG = {s['slug']: s for s in SERVICES}

# ---------------------------------------------------------------- projects
PROJECTS = [
    {
        'slug': 'tub-to-shower-bathroom-remodel', 'name': 'Tub-to-Shower Bathroom Remodel', 'service': 'bathroom-remodeling',
        'summary': 'An old tub alcove taken down to the studs and rebuilt as a walk-in shower with large-format tile, black fixtures and a sliding glass door, plus a new vanity and toilet.',
        'cover': 'sr_door', 'status': 'Demolition to finish',
        'sequence': [('Demolition', 'sr_demo'), ('Open framing', 'sr_framing'), ('Shower base', 'sr_base'), ('Wall tile', 'sr_tile'), ('Grout cleanup', 'sr_grout'), ('Glass door', 'sr_door')],
        'photos': ['sr_demo', 'sr_framing', 'sr_base', 'sr_tile', 'sr_grout', 'sr_fixtures', 'sr_head', 'sr_door'],
        'videos': ['sr_door_walk'],
        'visible': ['Old tub surround removed to the framing', 'New shower base in place of the tub', 'Large-format wall tile around the window', 'Black shower fixtures and sliding glass door', 'New vanity and toilet'],
    },
    {
        'slug': 'black-marble-look-panel-bathroom', 'name': 'Black Marble-Look Panel Bathroom', 'service': 'bathroom-remodeling',
        'summary': 'Floor-to-ceiling black wall panels with gold and white veining, installed from a ladder and finished beneath a modern light fixture.',
        'cover': 'pb_walls', 'status': 'Installation and walkthrough',
        'photos': ['pb_install', 'pb_walls'],
        'videos': ['pb_install_walk', 'pb_walk'],
        'visible': ['Black marble-look wall panels', 'Gold and white veining', 'Floor-to-ceiling installation'],
    },
    {
        'slug': 'white-kitchen-remodel', 'name': 'White Kitchen Remodel', 'service': 'kitchen-remodeling',
        'summary': 'Natural wood cabinets and a dark backsplash replaced by white cabinetry, a center island and dark wood-look flooring.',
        'cover': 'kitchen_finished', 'status': 'Before and after',
        'before_after': ('kitchen_before', 'kitchen_after'),
        'photos': ['kitchen_before', 'kitchen_after', 'kitchen_finished'],
        'visible': ['White kitchen cabinetry', 'Center island', 'Dark wood-look flooring', 'Updated lighting and finishes'],
    },
    {
        'slug': 'interior-renovation', 'name': 'Interior Renovation', 'service': 'interior-remodeling',
        'summary': 'A bright, open interior with white walls, a suspended ceiling with globe pendants and light wood-look flooring, documented from metal track and studs through drywall and ceiling grid.',
        'cover': 'bo_finished', 'status': 'Case study',
        'sequence': [('Layout', 'bo_track'), ('Framing', 'bo_studs'), ('Drywall', 'bo_drywall'), ('Ceiling grid', 'bo_ceiling'), ('Finished', 'bo_finished')],
        'photos': ['bo_finished', 'bo_track', 'bo_studs', 'bo_drywall', 'bo_ceiling'],
        'videos': ['bo_walk'],
        'visible': ['Metal floor track layout', 'Metal stud partition framing', 'Drywall hanging', 'Suspended ceiling grid and tiles', 'Light wood-look flooring and white baseboards'],
    },
    {
        'slug': 'custom-tv-media-wall', 'name': 'Custom TV Media Wall', 'service': 'media-walls',
        'summary': 'A statement TV wall built over plywood backing, with marble-look panels, dark vertical slats and an illuminated floating cabinet.',
        'cover': 'media_complete', 'status': 'Near completion',
        'sequence': [('Backing', 'media_backing'), ('Panels', 'media_panels'), ('Finishing', 'media_finishing'), ('Near completion', 'media_complete')],
        'photos': ['media_backing', 'media_panels', 'media_finishing', 'media_complete'],
        'visible': ['Plywood backing', 'Marble-look panels', 'Dark vertical slats', 'Illuminated floating cabinet'],
    },
    {
        'slug': 'tiled-shower-with-niche', 'name': 'Tiled Shower with Recessed Niche', 'service': 'bathroom-remodeling',
        'summary': 'Large-format marble-look wall tile with a recessed mosaic niche, a handheld shower fixture and a white shower base.',
        'cover': 'shower_niche', 'status': 'Finished',
        'photos': ['shower_niche', 'shower_alt'],
        'videos': ['vanity_walk'],
        'visible': ['Marble-look wall tile', 'Recessed mosaic niche', 'Handheld shower fixture', 'White shower base'],
    },
    {
        'slug': 'bathtub-surround-replacement', 'name': 'Bathtub Surround Replacement', 'service': 'bathroom-remodeling',
        'summary': 'Walls opened to the framing and insulation, then a new white surround fitted panel by panel around the tub.',
        'cover': 'tub_positioning', 'status': 'Work in progress',
        'sequence': [('Opened wall', 'tub_framing'), ('Insulation', 'tub_insulation'), ('Panel fitting', 'tub_positioning'), ('Surround work', 'tub_work')],
        'photos': ['tub_framing', 'tub_insulation', 'tub_handling', 'tub_positioning', 'tub_work'],
        'videos': ['tub_wip', 'tub_walk'],
        'visible': ['Exposed framing and supply lines', 'Foil-faced insulation', 'White surround panels', 'Fitting around the tub'],
    },
    {
        'slug': 'gray-double-vanity-remodel', 'name': 'Gray Double Vanity Remodel', 'service': 'bathroom-remodeling',
        'summary': 'The wall behind an old vanity opened to the studs, closed up and refinished, then a gray shaker double vanity set with a marble-look top, black faucets and a wide mirror.',
        'cover': 'gv_finished', 'status': 'Opened wall to finish',
        'sequence': [('Wall opened', 'gv_opened'), ('Opened to the studs', 'gv_rough'), ('Wall patched', 'gv_patched'), ('Wall finishing', 'gv_mud'), ('Finished vanity', 'gv_finished')],
        'photos': ['gv_opened', 'gv_rough', 'gv_rough2', 'gv_patched', 'gv_mud', 'gv_detail', 'gv_finished'],
        'visible': ['Vanity wall opened to the studs', 'Wall patched and refinished', 'Gray shaker double vanity', 'White marble-look top with black faucets', 'Wide mirror and six-light fixture'],
    },
    {
        'slug': 'kitchen-cabinet-installation', 'name': 'Kitchen Cabinet Installation', 'service': 'kitchen-remodeling',
        'summary': 'Oak upper and base cabinets hung, leveled and fastened along a kitchen wall beneath a vaulted ceiling.',
        'cover': 'cab_run', 'status': 'Installation in progress',
        'photos': ['cab_upper', 'cab_level', 'cab_run'],
        'visible': ['Oak upper cabinets', 'Base cabinet run', 'Cabinets leveled and fastened to the wall'],
    },
    {
        'slug': 'block-wall-framing-and-insulation', 'name': 'Block-Wall Framing & Insulation', 'service': 'basement-finishing',
        'summary': 'New wood framing fastened along concrete block walls, with batt insulation fitted between new studs to prepare walls for drywall.',
        'cover': 'bf_furring', 'status': 'Framing and insulation',
        'photos': ['bf_furring', 'bf_furring2', 'bf_insulation', 'bf_insulation2'],
        'videos': ['bf_walk'],
        'visible': ['Wood framing along concrete block walls', 'Batt insulation between studs', 'Walls prepared for drywall'],
    },
    {
        'slug': 'garage-drywall-and-floor-coating', 'name': 'Garage Drywall & Floor Coating', 'service': 'interior-remodeling',
        'summary': 'Open garage walls covered with new drywall and painted, then the slab finished with a gray flake floor coating.',
        'cover': 'gar_floor', 'status': 'Drywall to finished floor',
        'photos': ['gar_drywall', 'gar_floor', 'gar_floor2'],
        'videos': ['gar_coat_walk'],
        'visible': ['New drywall over open framing', 'Painted walls', 'Gray floor coating with color flakes'],
    },
    {
        'slug': 'double-vanity-bathroom', 'name': 'Double Vanity Bathroom', 'service': 'bathroom-remodeling',
        'summary': 'A white double vanity with gold-tone faucets and a framed mirror, with faucets fitted on site.',
        'cover': 'vanity_double', 'status': 'Finished',
        'photos': ['vanity_faucet', 'vanity_double'],
        'visible': ['White double vanity', 'Gold-tone faucets', 'Framed mirror'],
    },
    {
        'slug': 'basement-flooring-and-finish', 'name': 'Basement Flooring & Finish', 'service': 'basement-finishing',
        'summary': 'Light wood-look flooring and white baseboards carried through a basement room, hallway and bar area.',
        'cover': 'basement_bar_wide', 'status': 'Finished',
        'photos': ['basement_bar_wide', 'basement_reverse', 'basement_wide', 'basement_hall', 'basement_bar'],
        'videos': ['basement_walk'],
        'visible': ['Light wood-look flooring', 'White baseboards', 'Hallway and bar area', 'Suspended ceiling'],
    },
    {
        'slug': 'geometric-accent-wall', 'name': 'Geometric Accent Wall', 'service': 'custom-carpentry',
        'summary': 'Geometric decorative molding laid out and fitted by hand to give a plain wall depth and pattern.',
        'cover': 'molding', 'status': 'In progress',
        'photos': ['molding'],
        'visible': ['Geometric wall molding', 'Hand-fitted joints', 'Paint-ready finish'],
    },
    {
        'slug': 'fluted-accent-wainscot', 'name': 'Gold Fluted Accent Wainscot', 'service': 'custom-carpentry',
        'summary': 'Gold fluted panels bonded and fitted below painted walls, with a clean top edge and white baseboards.',
        'cover': 'fluted_adhesive', 'status': 'In progress',
        'photos': ['fluted_adhesive'],
        'videos': ['fluted_walk'],
        'visible': ['Gold fluted wall panels', 'Adhesive-mounted installation', 'Clean top edge and baseboards'],
    },
    {
        'slug': 'wood-look-plank-flooring', 'name': 'Wood-Look Plank Flooring', 'service': 'flooring',
        'summary': 'Light wood-look plank flooring laid row by row over a prepared subfloor, carried through the rooms of a home.',
        'cover': 'plank_install', 'status': 'In progress and walkthrough',
        'photos': ['plank_install'],
        'videos': ['plank_walk'],
        'visible': ['Light wood-look planks', 'Prepared wood subfloor', 'Staggered plank layout'],
    },
    {
        'slug': 'overhead-metal-framing', 'name': 'Overhead Metal Framing', 'service': 'interior-remodeling',
        'summary': 'Metal framing work carried out high in a large interior space, from a ladder and with care.',
        'cover': 'framing_install', 'status': 'In progress',
        'photos': ['framing_install', 'framing_detail'],
        'visible': ['Overhead metal framing', 'Work at height in a large interior'],
    },
]
PROJECT_BY_SLUG = {p['slug']: p for p in PROJECTS}

# Simple three-step version used on the home page, service pages and estimate page.
HOW_IT_WORKS = [
    ('Tell us about your project', 'Send a few photos and a short description online, or call (614) 805-3345. No account needed.'),
    ('Discuss your vision and receive an estimate', 'We talk through what you want and what your space needs, then prepare an estimate based on the scope we agree on.'),
    ('Transform your home', 'Once you approve the estimate, we schedule the work and walk through the finished result with you.'),
]

# Short labels for the estimate form's service dropdown (long names get cut off in phone pickers).
SERVICE_OPTION_LABELS = {
    'kitchen-remodeling': 'Kitchen remodeling', 'bathroom-remodeling': 'Bathroom remodeling',
    'basement-finishing': 'Basement finishing', 'custom-carpentry': 'Carpentry & accent walls',
    'media-walls': 'TV media wall', 'flooring': 'Flooring', 'interior-remodeling': 'Interior remodeling',
}

# Verified facts only (master prompt guardrails).
TRUST = [
    ('18 years', 'of hands-on experience'),
    ('Established 2020', 'Diamalaye Construction LLC'),
    ('Greater Columbus', 'Columbus & nearby suburbs'),
    ('Real project photos', 'Every photo here shows our own work'),
]

STAGE_RANK = {'after': 0, 'finished': 0, 'near-completion': 1, 'in-progress': 2, 'before': 3, 'illustrative': 4}

PROCESS = [
    ('Tell us about your project', 'Send photos and a short description, or call. We start by listening.'),
    ('Discuss scope and options', 'We talk through what you want, what the space needs and the choices available.'),
    ('Receive an estimate', 'You get a written estimate based on the scope we agreed on together.'),
    ('Schedule the agreed work', 'Once you approve the estimate, we schedule the work with you.'),
    ('Final walkthrough', 'We walk the finished work with you, so you can see every detail.'),
]

VALUES = [
    ('Reliability', 'Doing what we said we would do, when we said we would do it.'),
    ('Communication', 'Clear answers, regular updates and no surprises along the way.'),
    ('Integrity', 'Honest advice about your home, even when the answer is a smaller job.'),
    ('Quality workmanship', 'Careful preparation and clean finishes, including the parts you never see.'),
]

HOME_FAQ = [
    ('Which areas do you serve?', 'We serve Columbus, including the east, north and west sides, Franklin County and nearby suburbs: Dublin, Hilliard, Powell, Westerville, Worthington, Gahanna, New Albany, Reynoldsburg, Pickerington, Canal Winchester and Grove City. If you are nearby and not sure, include your ZIP code in your request and we will let you know.'),
    ('What kinds of projects do you take on?', 'Kitchen remodeling, bathroom work, basement finishing, flooring, custom carpentry and accent walls, TV media walls, framing, drywall and painting.'),
    ('How long has Diamalaye been in business?', 'Diamalaye Construction LLC was established in 2020. The owner brings 18 years of hands-on experience in construction and remodeling.'),
    ('How do I request an estimate?', 'Use the estimate request form or call (614) 805-3345. Photos of the space help us understand your project before we talk.'),
    ('Can I send photos of my space?', 'Yes. The estimate request form accepts photos, and they help us prepare for the first conversation.'),
]

TIMEFRAMES = ['As soon as possible', 'Within 1 to 3 months', 'In 3 to 6 months', 'Just planning for now']
BUDGETS = ['Not sure yet', 'Under $5,000', '$5,000 to $15,000', '$15,000 to $30,000', '$30,000 to $60,000', 'Over $60,000']
