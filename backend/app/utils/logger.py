import os
from datetime import datetime
LOG_FILE = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "admin_Log.txt")

def log_admin_action(admin_email: str, action: str, details: str = ""):
    timestamp = datetime.now().strftime("%Y-%d-%m %H:%M:%S")

    log_entry = f"[{timestamp}] {admin_email} | {action}"
    if details:
        log_entry += f" | {details}"
    log_entry += "\n"

    try:
        with open(LOG_FILE, "a", encoding="utf-8") as f:
            f.write(log_entry)
    except Exception as e:
        print(f"Ошибка записи лога: {e}")