import sys; from PIL import Image
n,tag,views=sys.argv[1:4]; ims=[Image.open(f'../renders/{n}_{tag}_{v}.png').resize((700,805)) for v in views.split(',')]
c=2 if len(ims)>2 else len(ims); o=Image.new('RGB',(700*c,805*((len(ims)+c-1)//c)))
for i,m in enumerate(ims): o.paste(m,((i%c)*700,(i//c)*805))
o.save('../renders/sheet.png')
