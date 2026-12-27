async function processItems(){
    try{
      const response = await fetch('data.json');
      const items = await response.json();
      items.forEach((item) =>{
        const box = document.createElement('div');
        box.classList.add('box');
        const artist = document.createElement('p');
        const song = document.createElement('p');
        document.body.append(box);
        artist.textContent = item.artist;
        song.textContent = item.song;
        box.append(artist);
        box.append(song);
      });
    } catch(error){
      console.error('Ошибка при загрузке файла:', error);
    }
}

processItems();
