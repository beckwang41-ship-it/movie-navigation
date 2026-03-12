import os
import re
import random

def process_html_files():
    files = ['yingshi.html', 'dongman.html', 'dianshiju.html', 'app.html', 'jilupian.html', 'zimu.html', 'tiyu.html']
    
    bg_classes = [
        'bg-streaming', 'bg-download', 'bg-resource', 'bg-global',
        'bg-index', 'bg-ai', 'bg-bt', 'bg-hot'
    ]
    
    # Regex to capture the resource-icon div
    icon_div_pattern = re.compile(r'<div class="resource-icon([^"]*)"([^>]*)>')
    
    for filename in files:
        filepath = os.path.join('/Users/beck/movie-navigation', filename)
        if not os.path.exists(filepath):
            continue
            
        with open(filepath, 'r', encoding='utf-8') as f:
            content = f.read()
            
        def div_repl(match):
            existing_classes = match.group(1).split()
            other_attrs = match.group(2)
            
            # Clean out any old bg-* or vibrant-* classes just in case
            cleaned_classes = [c for c in existing_classes if not c.startswith('bg-') and not c.startswith('vibrant-')]
            
            # Assign a random beautiful glow class
            glow_class = random.choice(bg_classes)
            
            return f'<div class="resource-icon {glow_class} group" {other_attrs}>'
            
        # Re-write the HTML
        new_content = icon_div_pattern.sub(div_repl, content)
        
        # We also need the parent .resource-card to act as 'group' hover trigger for Tailwind emulation,
        # but our hover effect is `.resource-card:hover .resource-icon::after`, so we actually
        # don't need 'group' class. Our custom CSS handles it natively without Tailwind groups.
        
        # Let's fix the div_repl to just add the bg class without group
        def pure_div_repl(match):
            existing_attr = match.group(1)
            other_attrs = match.group(2)
            glow_class = random.choice(bg_classes)
            return f'<div class="resource-icon {glow_class}"{other_attrs}>'
            
        new_content = icon_div_pattern.sub(pure_div_repl, content)
        
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(new_content)
            
        print(f"Applied glow classes to: {filename}")

if __name__ == "__main__":
    process_html_files()
