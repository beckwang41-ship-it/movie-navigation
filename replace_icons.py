import os
import re
import random

def replace_emojis():
    files = ['yingshi.html', 'dongman.html', 'dianshiju.html', 'app.html', 'jilupian.html', 'zimu.html', 'tiyu.html']
    
    # A list of generic, high-quality SVG icons to randomly assign to resources for now, 
    # since we don't have individual bespoke icons for all 80+ sites.
    # We will use some existing generic icons from assets/icons/
    
    available_icons = [
        "category-film.svg", "category-sparkles.svg", "category-tv.svg", 
        "category-smartphone.svg", "category-subtitles.svg", "category-trophy.svg", 
        "category-clapper.svg", "ui-search.svg", "ui-rocket.svg"
    ]
    
    # Pattern to find the resource-icon div and its emoji content
    pattern = re.compile(r'<div class="resource-icon">(.*?)</div>', re.DOTALL)
    
    for filename in files:
        filepath = os.path.join('/Users/beck/movie-navigation', filename)
        if not os.path.exists(filepath):
            continue
            
        with open(filepath, 'r', encoding='utf-8') as f:
            content = f.read()
            
        # Function to replace the matched emoji with an SVG
        def replacement_func(match):
            emoji = match.group(1).strip()
            # We pick a random icon from our available set to give it variety but a unified style
            icon_file = random.choice(available_icons)
            return f'<div class="resource-icon" aria-hidden="true" title="原图标: {emoji}"><img class="ui-icon" src="assets/icons/{icon_file}" alt=""></div>'
            
        new_content = pattern.sub(replacement_func, content)
        
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(new_content)
        
        print(f"Processed {filename}")

if __name__ == "__main__":
    replace_emojis()
