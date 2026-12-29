# Picks BodyParts3D parts for the 3D body: superficial muscles mapped to the app's 18 muscle
# slugs, a few unmapped muscles for shape (neck), and bones for head/hands/feet/frame.
import re, json, sys
rows = [l.rstrip('\n').split('\t') for l in open('/tmp/all_parts.txt') if '\t' in l]
RULES = [  # (slug, regex on the part name) — first match wins
 ('chest',      r'pectoralis major'),
 ('deltoids',   r'deltoid(?!.*(tendon|bursa))'),
 ('trapezius',  r'trapezius'),
 ('upper-back', r'latissimus dorsi|rhomboid|teres major|teres minor|infraspinatus|supraspinatus'),
 ('serratus',   r'serratus anterior'),
 ('biceps',     r'biceps brachii|brachialis$|left brachialis|right brachialis|coracobrachialis'),
 ('triceps',    r'triceps brachii|anconeus'),
 ('forearm',    r'brachioradialis|flexor carpi|extensor carpi|palmaris longus|pronator teres|flexor digitorum superficialis|extensor digitorum$|(left|right) extensor digitorum$|extensor digiti minimi|abductor pollicis longus|extensor pollicis|flexor pollicis longus|supinator'),
 ('abs',        r'rectus abdominis|pyramidalis'),
 ('obliques',   r'external oblique|internal oblique'),
 ('lower-back', r'iliocostalis|longissimus(?! capitis)|spinalis|quadratus lumborum'),
 ('gluteal',    r'gluteus maximus|gluteus medius|tensor fasciae latae'),
 ('quadriceps', r'rectus femoris|vastus'),
 ('hamstring',  r'biceps femoris|semitendinosus|semimembranosus'),
 ('adductors',  r'adductor longus|adductor magnus|adductor brevis|gracilis|pectineus'),
 ('hip-flexors',r'sartorius|psoas major|iliacus'),
 ('calves',     r'gastrocnemius|soleus'),
 ('tibialis',   r'tibialis anterior|extensor digitorum longus|extensor hallucis longus|fibularis longus|fibularis brevis|peroneus'),
 ('_muscle',    r'sternocleidomastoid|splenius|levator scapulae|platysma|temporalis|masseter|occipitofrontalis|epicranius'),
 ('_bone',      r'cranium|skull|frontal bone|parietal bone|occipital bone|temporal bone|mandible|maxilla|zygomatic|nasal bone|sphenoid|^.*(left|right) (humerus|radius|ulna|femur|tibia|fibula|patella|clavicle|scapula|hip bone|calcaneus|talus)$|sacrum|coccyx|sternum|manubrium|xiphoid|vertebra|atlas$|axis$|rib\\b|carpal|metacarp|phalanx|phalanges|scaphoid|lunate|triquetrum|pisiform|trapezium|trapezoid|capitate|hamate|navicular|cuboid|cuneiform|metatars'),
]
EXCL = r'tendon|bursa|nerve|artery|vein|branch|synovial|perimysium|fascia of|aponeurosis|retinaculum|cartilage|joint|ligament|tooth|periodont'
out, by = [], {}
for f, name in rows:
    n = name.lower()
    if re.search(EXCL, n): continue
    for slug, rx in RULES:
        if re.search(rx, n):
            out.append({'file': f, 'name': name, 'slug': slug}); by.setdefault(slug, []).append(name); break
for k, v in by.items(): print(f'{k:12s} {len(v):3d}  e.g. ' + '; '.join(sorted(set(re.sub(r"\b(left|right)\b ?", "", x, flags=re.I) for x in v))[:4]))
print('total', len(out))
json.dump(out, open('/home/claude/m3d/selection.json', 'w'), indent=1)
