import os
import re
import random

def apply_vibrant_icons():
    files = ['yingshi.html', 'dongman.html', 'dianshiju.html', 'app.html', 'jilupian.html', 'zimu.html', 'tiyu.html']
    
    # Map file categories to specific themes of icons and colors
    theme_mapping = {
        'yingshi.html': {'colors': ['blue', 'purple', 'teal'], 'icons': ['category-film.svg', 'ui-rocket.svg', 'category-tv.svg']},
        'dongman.html': {'colors': ['pink', 'purple'], 'icons': ['category-sparkles.svg']},
        'dianshiju.html': {'colors': ['purple', 'blue'], 'icons': ['category-tv.svg']},
        'app.html': {'colors': ['green', 'teal'], 'icons': ['category-smartphone.svg']},
        'jilupian.html': {'colors': ['amber', 'green'], 'icons': ['category-clapper.svg']},
        'zimu.html': {'colors': ['blue'], 'icons': ['category-subtitles.svg']},
        'tiyu.html': {'colors': ['teal', 'blue'], 'icons': ['category-trophy.svg']}
    }
    
    # Generic fallback
    generic_colors = ['blue', 'pink', 'amber', 'teal', 'purple', 'green']
    generic_icons = ["category-film.svg", "category-sparkles.svg", "category-tv.svg", 
                    "category-smartphone.svg", "category-subtitles.svg", "category-trophy.svg", 
                    "category-clapper.svg", "ui-search.svg", "ui-rocket.svg"]

    # Pattern to find any existing resource-icon div (previously replaced with just SVG by script)
    # We want to replace <div class="resource-icon" ...><img ... src="assets/icons/X" ...></div>
    # with <div class="resource-icon vibrant-COLOR" ...><img ... src="assets/icons/Y" ...></div>
    pattern = re.compile(r'<div class="resource-icon"([^>]*)><img class="ui-icon" src="assets/icons/[^"]+" alt=""></div>', re.DOTALL)
    
    # Let's also handle the case where we are backing out of emoji from the original html (if script 1 failed or we want to overwrite from scratch)
    emoji_pattern = re.compile(r'<div class="resource-icon">(.*?)</div>', re.DOTALL)
    
    for filename in files:
        filepath = os.path.join('/Users/beck/movie-navigation', filename)
        if not os.path.exists(filepath):
            continue
            
        with open(filepath, 'r', encoding='utf-8') as f:
            content = f.read()
            
        colors = theme_mapping.get(filename, {}).get('colors', generic_colors)
        icons = theme_mapping.get(filename, {}).get('icons', generic_icons)
            
        # Function to replace existing (emoji or basic svg) with vibrant svg
        def replacement_func(match):
            color = random.choice(colors)
            icon_file = random.choice(icons)
            
            # If match had an aria-hidden etc, keep it, otherwise add it
            attr = match.group(1).strip() if len(match.groups()) > 0 and 'aria-hidden' in match.group(0) else 'aria-hidden="true"'
            
            return f'<div class="resource-icon vibrant-{color}" {attr}><img class="ui-icon" src="assets/icons/{icon_file}" alt=""></div>'
            
        new_content = emoji_pattern.sub(replacement_func, content)
        # If the file was already processed by the previous script, the emoji pattern won't match, so we use the tag pattern
        new_content = pattern.sub(replacement_func, new_content)

        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(new_content)
        
        print(f"Processed {filename} with vibrant themes")

if __name__ == "__main__":
    apply_vibrant_icons()
