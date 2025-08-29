import json
import os
import shutil
from pathlib import Path
import tkinter as tk
from tkinter import ttk, filedialog, messagebox

# Try to use ttkbootstrap for nicer styling
try:
    import ttkbootstrap as tb
    from ttkbootstrap.constants import *
    BOOTSTRAP = True
except Exception:
    BOOTSTRAP = False

# Pillow for image preview
try:
    from PIL import Image, ImageTk
    PIL_OK = True
except Exception:
    PIL_OK = False

DATA_FILE = 'gifts.json'
IMAGES_DIR = Path('images')
IMAGES_DIR.mkdir(exist_ok=True)

class EditorApp:
    def __init__(self, root):
        self.root = root
        self.root.title('Wishlist Editor')
        if BOOTSTRAP:
            self.style = tb.Style('flatly')
        else:
            self.style = ttk.Style()
        self.gifts = []
        self.selected_index = None
        self.load_data()
        self.build_ui()
        self.refresh_list()

    def load_data(self):
        if not os.path.exists(DATA_FILE):
            # create empty
            with open(DATA_FILE, 'w', encoding='utf-8') as f:
                json.dump([], f, indent=2, ensure_ascii=False)
        with open(DATA_FILE, 'r', encoding='utf-8') as f:
            try:
                self.gifts = json.load(f)
            except Exception:
                # fallback if file corrupted
                self.gifts = []
                with open(DATA_FILE, 'w', encoding='utf-8') as fw:
                    json.dump([], fw, indent=2, ensure_ascii=False)

    def save_data(self):
        with open(DATA_FILE, 'w', encoding='utf-8') as f:
            json.dump(self.gifts, f, indent=2, ensure_ascii=False)

    def build_ui(self):
        left = ttk.Frame(self.root)
        left.pack(side='left', fill='y', padx=10, pady=10)
        right = ttk.Frame(self.root)
        right.pack(side='right', fill='both', expand=True, padx=10, pady=10)

        # list
        self.tree = ttk.Treeview(left, columns=('nom','cat','prix'), show='headings', height=20)
        self.tree.heading('nom', text='Nom')
        self.tree.heading('cat', text='Catégorie')
        self.tree.heading('prix', text='Prix FCFA')
        self.tree.pack(fill='y')
        self.tree.bind('<<TreeviewSelect>>', self.on_select)

        btn_frame = ttk.Frame(left)
        btn_frame.pack(pady=8)
        ttk.Button(btn_frame, text='Nouveau', command=self.new_item).grid(row=0, column=0, padx=4)
        ttk.Button(btn_frame, text='Supprimer', command=self.delete_item).grid(row=0, column=1, padx=4)
        ttk.Button(btn_frame, text='Sauvegarder', command=self.save_data).grid(row=0, column=2, padx=4)
        ttk.Button(btn_frame, text='Exporter JSON', command=self.export_json).grid(row=1, column=0, columnspan=3, pady=6)

        # form
        form = ttk.Frame(right)
        form.pack(fill='both', expand=True)

        ttk.Label(form, text='Nom').grid(row=0, column=0, sticky='w', pady=4)
        self.nom = ttk.Entry(form, width=40)
        self.nom.grid(row=0, column=1, sticky='w')

        ttk.Label(form, text='Importance').grid(row=1, column=0, sticky='w', pady=4)
        self.importance = ttk.Combobox(form, values=['Haute','Moyen','Faible'])
        self.importance.grid(row=1, column=1, sticky='w')

        ttk.Label(form, text='Catégorie').grid(row=2, column=0, sticky='w', pady=4)
        self.categorie = ttk.Entry(form)
        self.categorie.grid(row=2, column=1, sticky='w')

        ttk.Label(form, text='Lien produit').grid(row=3, column=0, sticky='w', pady=4)
        self.lien = ttk.Entry(form, width=60)
        self.lien.grid(row=3, column=1, sticky='w')

        ttk.Label(form, text='Prix FCFA').grid(row=4, column=0, sticky='w', pady=4)
        self.prix = ttk.Entry(form)
        self.prix.grid(row=4, column=1, sticky='w')

        ttk.Label(form, text='Image').grid(row=5, column=0, sticky='w', pady=4)
        img_frame = ttk.Frame(form)
        img_frame.grid(row=5, column=1, sticky='w')
        self.img_path_var = tk.StringVar()
        ttk.Entry(img_frame, textvariable=self.img_path_var, width=40).grid(row=0, column=0)
        ttk.Button(img_frame, text='Importer...', command=self.import_image).grid(row=0, column=1, padx=6)

        # image preview
        self.preview_label = ttk.Label(form)
        self.preview_label.grid(row=6, column=1, pady=8)

        # save/update
        action_frame = ttk.Frame(form)
        action_frame.grid(row=7, column=1, pady=8, sticky='e')
        ttk.Button(action_frame, text='Enregistrer', command=self.save_item).grid(row=0, column=0)

    def refresh_list(self):
        for i in self.tree.get_children():
            self.tree.delete(i)
        for idx, g in enumerate(self.gifts):
            self.tree.insert('', 'end', iid=str(idx), values=(g.get('nom',''), g.get('categorie',''), g.get('prix_fcfa','')))

    def on_select(self, event):
        sel = self.tree.selection()
        if not sel: return
        idx = int(sel[0])
        self.selected_index = idx
        g = self.gifts[idx]
        self.nom.delete(0,'end'); self.nom.insert(0, g.get('nom',''))
        self.importance.set(g.get('importance',''))
        self.categorie.delete(0,'end'); self.categorie.insert(0, g.get('categorie',''))
        self.lien.delete(0,'end'); self.lien.insert(0, g.get('lien_produit',''))
        self.prix.delete(0,'end'); self.prix.insert(0, str(g.get('prix_fcfa','')))
        self.img_path_var.set(g.get('chemin_image_rel',''))
        self.update_preview(g.get('chemin_image_rel',''))

    def new_item(self):
        self.selected_index = None
        self.nom.delete(0,'end')
        self.importance.set('Moyen')
        self.categorie.delete(0,'end')
        self.lien.delete(0,'end')
        self.prix.delete(0,'end')
        self.img_path_var.set('')
        self.update_preview(None)

    def delete_item(self):
        if self.selected_index is None:
            messagebox.showinfo('Info','Sélectionne un item à supprimer')
            return
        if messagebox.askyesno('Confirmer','Supprimer cet élément ?'):
            del self.gifts[self.selected_index]
            self.save_data()
            self.refresh_list()
            self.new_item()

    def validate_fields(self):
        # prix numeric
        try:
            if self.prix.get().strip() != '':
                int(self.prix.get())
        except ValueError:
            messagebox.showerror('Erreur','Le prix doit être un nombre entier')
            return False
        # lien minimal
        if self.lien.get().strip() and not (self.lien.get().startswith('http://') or self.lien.get().startswith('https://')):
            messagebox.showerror('Erreur','Le lien doit commencer par http:// ou https://')
            return False
        return True

    def save_item(self):
        if not self.validate_fields(): return
        item = {
            'nom': self.nom.get().strip(),
            'importance': self.importance.get().strip() or 'Moyen',
            'categorie': self.categorie.get().strip(),
            'lien_produit': self.lien.get().strip(),
            'prix_fcfa': int(self.prix.get()) if self.prix.get().strip() else 0,
            'chemin_image_rel': self.img_path_var.get().strip()
        }
        if self.selected_index is None:
            # new
            # generate id
            item['id'] = 'g' + str(len(self.gifts)+1)
            self.gifts.append(item)
        else:
            item['id'] = self.gifts[self.selected_index].get('id') or ('g' + str(self.selected_index+1))
            self.gifts[self.selected_index] = item
        self.save_data()
        self.refresh_list()
        messagebox.showinfo('Sauvegardé','Les modifications ont été enregistrées')

    def import_image(self):
        path = filedialog.askopenfilename(title='Sélectionner une image', filetypes=[('Images','*.png *.jpg *.jpeg *.gif')])
        if not path: return
        dest = IMAGES_DIR / Path(path).name
        try:
            shutil.copy(path, dest)
            rel = str(dest.as_posix())
            self.img_path_var.set(rel)
            self.update_preview(rel)
        except Exception as e:
            messagebox.showerror('Erreur', f"Impossible d'importer l'image: {e}")

    def update_preview(self, path):
        if not path:
            self.preview_label.config(image='', text='(aucune image)')
            return
        if PIL_OK:
            try:
                img = Image.open(path)
                img.thumbnail((240,160))
                self._tkimg = ImageTk.PhotoImage(img)
                self.preview_label.config(image=self._tkimg, text='')
            except Exception:
                self.preview_label.config(image='', text='Aperçu indisponible')
        else:
            # fallback: just text
            self.preview_label.config(text=path)

    def export_json(self):
        # export a copy to user-selected file
        save_path = filedialog.asksaveasfilename(title='Exporter JSON', defaultextension='.json', filetypes=[('JSON','*.json')])
        if not save_path:
            return
        try:
            with open(save_path, 'w', encoding='utf-8') as f:
                json.dump(self.gifts, f, indent=2, ensure_ascii=False)
            messagebox.showinfo('Exporté', f'Fichier exporté: {save_path}')
        except Exception as e:
            messagebox.showerror('Erreur', f'Impossible d\'exporter: {e}')

if __name__ == '__main__':
    if BOOTSTRAP:
        root = tb.Window(themename='flatly')
    else:
        root = tk.Tk()
    app = EditorApp(root)
    root.mainloop()
