#!/usr/bin/env python3
"""
Image processor: Clean + Metadata + Steganography
Usage: python process_image.py <input_path> <output_path> [owner_name]
"""
import sys
import os
import shutil
from datetime import datetime
from PIL import Image
from PIL.PngImagePlugin import PngInfo
import piexif

LOG_DIR = os.getenv('LOG_DIR', os.path.join(os.path.dirname(__file__), 'logs'))
LOG_FILE = os.path.join(LOG_DIR, 'queue_processor.log')

def load_env():
    env_file = os.path.join(os.path.dirname(__file__), '.env')
    if os.path.exists(env_file):
        with open(env_file) as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith('#') and '=' in line:
                    key, value = line.split('=', 1)
                    os.environ.setdefault(key.strip(), value.strip('"\''))

load_env()
DEFAULT_OWNER = os.getenv('OWNER_NAME', 'XModel AI Studio')

def write_log(message, level='INFO'):
    timestamp = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
    log_message = f"[{timestamp}] [{level}] [Python] {message}\n"
    
    # Ensure log directory exists
    log_dir = os.path.dirname(LOG_FILE)
    if not os.path.exists(log_dir):
        os.makedirs(log_dir, exist_ok=True)
    
    with open(LOG_FILE, 'a') as f:
        f.write(log_message)

def backup_original(input_path):
    """Backup original file to CDN ori directory"""
    try:
        # Resolve ori directory from env or relative to CDN_DIR / repo
        cdn_base = os.getenv('CDN_BASE_DIR')
        if not cdn_base:
            cdn_dir = os.getenv('CDN_DIR')
            cdn_base = os.path.dirname(cdn_dir.rstrip('/\\')) if cdn_dir else os.path.join(os.path.dirname(__file__), '..', 'cdn')
        ori_dir = os.getenv('ORI_DIR', os.path.join(cdn_base, 'ori'))
        os.makedirs(ori_dir, exist_ok=True)
        
        # Generate backup filename with timestamp
        filename = os.path.basename(input_path)
        name, ext = os.path.splitext(filename)
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
        backup_filename = f"{name}_{timestamp}{ext}"
        backup_path = os.path.join(ori_dir, backup_filename)
        
        # Copy original file
        shutil.copy2(input_path, backup_path)
        write_log(f"Original backed up to: {backup_path}")
        return backup_path
    except Exception as e:
        write_log(f"Backup failed: {str(e)}", 'WARNING')
        return None

def process_image(input_path, output_path, owner=None):
    """4 bước: Backup + Clean + Metadata + Steganography + Thumbnail"""
    
    if owner is None:
        owner = DEFAULT_OWNER
    
    write_log(f"Processing image: {input_path}")
    
    # Backup original file
    backup_original(input_path)
    
    # Đọc magic bytes
    with open(input_path, 'rb') as f:
        magic = f.read(4)
    
    # Bước 1: Clean + Load
    img = Image.open(input_path).convert('RGB')
    
    # Bước 2: Add steganography watermark (LSB)
    pixels = img.load()
    binary_text = ''.join(format(ord(c), '08b') for c in owner) + '00000000'
    
    data_index = 0
    for y in range(min(img.height, 100)):
        for x in range(img.width):
            if data_index < len(binary_text):
                r, g, b = pixels[x, y]
                r = (r & 0xFE) | int(binary_text[data_index])
                pixels[x, y] = (r, g, b)
                data_index += 1
            else:
                break
        if data_index >= len(binary_text):
            break
        
    # Bước 3: Save original với metadata
    if magic[:3] == b'\xff\xd8\xff':  # JPEG
        try:
            exif_dict = {
                "0th": {
                    piexif.ImageIFD.Artist: owner.encode('utf-8'),
                    piexif.ImageIFD.Copyright: f"© {owner}".encode('utf-8')
                }
            }
            exif_bytes = piexif.dump(exif_dict)
            img.save(output_path, 'JPEG', quality=95, exif=exif_bytes, optimize=True)
        except Exception as e:
            # Fallback: save without EXIF if encoding fails
            write_log(f"EXIF encoding failed, saving without metadata: {str(e)}", 'WARNING')
            img.save(output_path, 'JPEG', quality=95, optimize=True)
    else:  # PNG
        metadata = PngInfo()
        metadata.add_text("Author", owner)
        metadata.add_text("Copyright", f"© {owner}")
        img.save(output_path, 'PNG', pnginfo=metadata, optimize=True)
    
    write_log(f"Image processed successfully: {output_path}", 'SUCCESS')
    
    # Bước 4: Create thumbnail (before saving original)
    # remove .processed if any
    clean_path = output_path.removesuffix('.processed')
    # split name + extension
    name, ext = os.path.splitext(clean_path)
    thumbnail_path = f"{name}_thumb{ext}"
    # create thumbnail
    create_thumbnail(img, thumbnail_path, magic)
    
    write_log(f"Thumbnail created: {thumbnail_path}", 'SUCCESS')
    return True

def create_thumbnail(img, output_path, magic):
    """Create optimized thumbnail"""
    # Calculate thumbnail size (max width 400px, keep aspect ratio)
    max_width = 400
    if img.width > max_width:
        ratio = max_width / img.width
        new_height = int(img.height * ratio)
        thumb = img.resize((max_width, new_height), Image.Resampling.LANCZOS)
    else:
        thumb = img.copy()
    
    # Save thumbnail
    if magic[:3] == b'\xff\xd8\xff':  # JPEG
        thumb.save(output_path, 'JPEG', quality=85, optimize=True)
    else:  # PNG
        thumb.save(output_path, 'PNG', optimize=True)

if __name__ == '__main__':
    if len(sys.argv) < 3:
        print("Usage: python process_image.py <input> <output> [owner]")
        sys.exit(1)
    
    input_path = sys.argv[1]
    output_path = sys.argv[2]
    owner = sys.argv[3] if len(sys.argv) > 3 else DEFAULT_OWNER
    
    try:
        process_image(input_path, output_path, owner)
        print("OK")
    except Exception as e:
        write_log(f"Error processing {input_path}: {str(e)}", 'ERROR')
        print(f"ERROR: {e}")
        sys.exit(1)
