from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from .database import engine, Base
from .routers import auth, products, cart, orders, admin
import os
from dotenv import load_dotenv

load_dotenv()

Base.metadata.create_all(bind=engine)

app = FastAPI(title="АТОМ магазин API", redirect_slashes=False)

cors_origins_str = os.getenv("CORS_ORIGINS", "http://localhost:5500,http://localhost:8000")
cors_origins = [origin.strip() for origin in cors_origins_str.split(",")]

app.add_middleware(CORSMiddleware, allow_origins=cors_origins, allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])

app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(products.router, prefix="/api/products", tags=["products"])
app.include_router(cart.router, prefix="/api/cart", tags=["cart"])
app.include_router(orders.router, prefix="/api/orders", tags=["orders"])
app.include_router(admin.router, prefix="/api/admin", tags=["admin"])

BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(__file__)))  # D:\Atom_Store
frontend_path = os.path.join(BASE_DIR, "frontend")

print(f"Frontend: {frontend_path}")

if os.path.exists(frontend_path):
    assets_path = os.path.join(frontend_path, "assets")
    pages_path = os.path.join(frontend_path, "pages")

    if os.path.exists(assets_path):
        app.mount("/assets", StaticFiles(directory=assets_path), name="assets")
    if os.path.exists(pages_path):
        app.mount("/pages", StaticFiles(directory=pages_path), name="pages")

    index_path = os.path.join(frontend_path, "index.html")

    @app.get("/")
    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str = ""):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not found")
        if os.path.exists(index_path):
            return FileResponse(index_path)
        return {"message": "Frontend not found"}
else:
    print("Frontend не найден, только API")

    @app.get("/")
    def root():
        return {"message": "API магазина АТОМ работает"}