import os
import re
import random

def inject_posters():
    filepath = '/Users/beck/movie-navigation/index.html'
    posters_dir = '/Users/beck/movie-navigation/assets/images/posters'
    
    # Get all successfully downloaded posters
    posters = [f for f in os.listdir(posters_dir) if f.endswith('.jpg')]
    
    if not posters:
        print("No posters found!")
        return
        
    # We will create 3 tracks. Each track needs enough posters to overflow the screen twice for seamless looping.
    # At 36px width + 8px gap = 44px per item. A 2000px wide screen needs ~45 items to fill once.
    # So we need about 90 items per track to loop seamlessly.
    # Since we have ~15 unique posters, we just multiply the list and shuffle it to make 90 items.
    
    def generate_track_html():
        track_items = []
        # Create a pool of 90 items
        pool = posters * 6 
        random.shuffle(pool)
        
        for poster in pool:
            # We add a nested div for the CSS styling and the actual image
            img_html = f'<div class="poster-item"><img src="assets/images/posters/{poster}" alt="" loading="lazy"></div>'
            track_items.append(img_html)
            
        return "\n                ".join(track_items)
        
    track1 = generate_track_html()
    track2 = generate_track_html()
    track3 = generate_track_html()
    
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()
        
    # Replace the empty tracks with the generated HTML
    content = re.sub(
        r'<div class="poster-track track-1">.*?</div>',
        f'<div class="poster-track track-1">\n                {track1}\n            </div>',
        content,
        flags=re.DOTALL
    )
    
    content = re.sub(
        r'<div class="poster-track track-2">.*?</div>',
        f'<div class="poster-track track-2">\n                {track2}\n            </div>',
        content,
        flags=re.DOTALL
    )
    
    content = re.sub(
        r'<div class="poster-track track-3">.*?</div>',
        f'<div class="poster-track track-3">\n                {track3}\n            </div>',
        content,
        flags=re.DOTALL
    )
    
    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(content)
        
    print("Injected posters into index.html successfully.")

if __name__ == "__main__":
    inject_posters()
