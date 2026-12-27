// Кнопки плеера
const mixButton = document.querySelector('.player__buttons__mix');
const prevButton = document.querySelector('.player__buttons__prev');
const playButton = document.querySelector('.player__buttons__play');
const nextButton = document.querySelector('.player__buttons__next');
const repeatButton = document.querySelector('.player__buttons__loop');
const volumeButton = document.querySelector('.player__buttons__volume-control__volume');


// О треке
const trackCover = document.querySelector('.player__track__cover');
const trackTitle = document.querySelector('.player__track__desc__title');
const trackArtists = document.querySelector('.player__track__desc__artists');
const openCoverImg = document.querySelector('.open-cover-img');


// Прогресс
const progress = document.querySelector('.player__progress');
const currentTime = document.querySelector('.player__time__current-time');
const trackDuration = document.querySelector('.player__time__duration');


// Аудио и переменные состояния
const audio = document.createElement("audio");

let allTracks = [];
let allArtists = [];
let allAlbums = [];
let currentSongIndex = 0;
let currentPlaylist = allTracks; // По умолчанию играет общий список синглов
let currentPlaylistCover = null; // Обложка для текущего списка (нужна для альбомов)
let originalPlaylist = [...allTracks]; // Хранит треки в исходном порядке
let isShuffled = false;
let isRepeated = false;
let hasPlaybackStarted = false; // Флаг: запускал ли пользователь воспроизведение

let navigationHistory = []; // Стек истории переходов
let currentOpenedAlbum = null; // Хранит текущий открытый альбом

// Сохраняем текущее состояние перед переходом на новый экран
function pushHistory() {
    const activePage = document.querySelector('.page.active');
    if (!activePage) return;

    navigationHistory.push({
        pageId: activePage.id,
        artistName: artistProfileName.textContent,
        artistImg: artistProfileImg.src,
        album: currentOpenedAlbum,
        albumBackTab: closeOpenAlbum ? closeOpenAlbum.dataset.tab : 'artist-profile'
    });
}

// Возврат на предыдущий экран из стека истории
function goBack() {
    if (navigationHistory.length === 0) {
        openPage('playlist');
        return;
    }

    const prevState = navigationHistory.pop();

    if (prevState.pageId === 'artist-profile') {
        artistProfileName.textContent = prevState.artistName;
        artistProfileImg.src = prevState.artistImg;
        appendSingle();
        appendAlbum();
    } else if (prevState.pageId === 'open-album' && prevState.album) {
        renderAlbumContent(prevState.album, prevState.albumBackTab);
    } else if (prevState.pageId === 'artists-singles') {
        artistProfileName.textContent = prevState.artistName;
        artistProfileImg.src = prevState.artistImg;
        appendAllSingles();
    } else if (prevState.pageId === 'artists-albums') {
        artistProfileName.textContent = prevState.artistName;
        artistProfileImg.src = prevState.artistImg;
        appendAllAlbums();
    }

    openPage(prevState.pageId);
}



// Профиль исполнителя, обложка и открывающаяся панель
const artistOpenGrid = document.querySelector('.artist-open__grid');
const artistProfile = document.querySelector('.artist-profile');
const artistProfileImg = document.querySelector('.artist-profile__content__img');
const artistProfileName = document.querySelector('.artist-profile__content__name');
const artistOpen = document.querySelector('.artist-open');
const openCover = document.querySelector('.open-cover');
const openCoverBack = document.querySelector('.open-cover-back');
const closeArtistProfile = document.querySelector('.artist-profile .page-button');


// Единая функция переключения внутренних страниц
function openPage(pageId) {
    document.querySelectorAll('.page-button').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));

    const targetPage = document.getElementById(pageId);
    if(targetPage) targetPage.classList.add('active');
}


// Функция обновления
function update(track, customCover = null) {
    if(!track) return;

    const coverSrc = customCover || track.cover;
    trackCover.src = coverSrc;
    openCoverImg.src = coverSrc;
    trackTitle.textContent = track.title;

    const artistsArray = getTrackArtists(track);
    const artistsText = artistsArray.join(', ');
    trackArtists.textContent = artistsText;
    if(hasPlaybackStarted) {
        document.title = `${track.title} - ${artistsText}`;
    }

    audio.src = track.audio || '';
    audio.onloadedmetadata = () => {
        progress.value = 0;
        progress.max = audio.duration;
        trackDuration.textContent = sToStr(Math.round(audio.duration));
    };

    artistOpenGrid.innerHTML = '';
    const fragment = document.createDocumentFragment();

    artistsArray.forEach((artistName) => {
        const foundArtist = allArtists.find(item => item.text == artistName);
        const card = document.createElement('div');
        const img = document.createElement('img');
        const name = document.createElement('p');

        card.classList.add('artist-open__grid-element');
        name.textContent = artistName;
        img.src = foundArtist ? foundArtist.photo : 'artists/default-artist.webp';

        card.append(img, name);
        card.addEventListener('click', () => {
            // Если нажали на того же самого артиста, профиль которого уже открыт — просто закрываем панель
            const activePage = document.querySelector('.page.active');
            if (activePage && activePage.id === 'artist-profile' && artistProfileName.textContent === artistName) {
                artistOpen.classList.remove('active');
                return;
            }

            pushHistory(); // Запоминаем, откуда пришли (треклист, профиль Артиста 1 или альбом) 

            artistProfileName.textContent = artistName;
            artistProfileImg.src = foundArtist ? foundArtist.photo : 'artists/default-artist.webp';

            appendSingle();
            appendAlbum();

            artistOpen.classList.remove('active');
            openPage('artist-profile');
        });

        fragment.append(card);
    });

    artistOpenGrid.append(fragment);
    syncActiveTrackUI();
}


// Получение исполнителей трека
function getTrackArtists(track) {
    if(Array.isArray(track.artists)) {
        return track.artists;
    }

    const artists = [];

    for(const key in track) {
        if(key.startsWith('artist')) {
            artists.push(track[key]);
        }
    }

    return artists;
}


// Определение, из какого плейлиста играет трек
function playTrackFromList(list, index, customCover = null) {
    hasPlaybackStarted = true;
    originalPlaylist = [...list];
    currentPlaylistCover = customCover;
    const clickedTrack = list[index];

    if (isShuffled) {
        // Берем все треки, кроме выбранного, и перемешиваем их
        const remainingTracks = list.filter((_, i) => i !== index);
        for (let i = remainingTracks.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [remainingTracks[i], remainingTracks[j]] = [remainingTracks[j], remainingTracks[i]];
        }
        // Ставим нажатый трек первым, остальные — в случайном порядке за ним
        currentPlaylist = [clickedTrack, ...remainingTracks];
        currentSongIndex = 0;
    } else {
        currentPlaylist = [...list];
        currentSongIndex = index;
    }

    update(clickedTrack, customCover);
    playButton.src = 'icons/main-pause-icon.svg';
    audio.play();
    syncActiveTrackUI();
}


// Создание карточки чего-либо
function createTrackCard({track, cover, artistName, cardClass, hoverClass, hoverIcon, onClick}) {
    const card = document.createElement('div');
    const img = document.createElement('img');
    const about = document.createElement('div');
    const title = document.createElement('div');
    const artist = document.createElement('div');
    const hover = document.createElement('div');
    const hoverImg = document.createElement('img');

    card.classList.add(cardClass);
    img.classList.add('track-img');
    about.classList.add('track-about');
    title.classList.add('track-title');
    artist.classList.add('track-artist');
    hover.classList.add(hoverClass);

    img.src = cover || track.cover;
    title.textContent = track.title;
    artist.textContent = artistName || getTrackArtists(track).join(', ');
    hoverImg.src = hoverIcon;

    hover.append(hoverImg);
    about.append(title, artist);
    card.append(img, about, hover);
    card.addEventListener('click', onClick);

    return card;
}


// Подсвечивание играющего трека
function syncActiveTrackUI() {
    if (!hasPlaybackStarted) return;

    const currentTrack = currentPlaylist[currentSongIndex];
    if (!currentTrack) return;

    const normalize = (str) => str.trim().toLowerCase().replace(/’/g, "'");
    const targetTitle = normalize(currentTrack.title);

    document.querySelectorAll('.track, .single-grid, .album-grid, .all-single-grid').forEach(el => {
        el.classList.remove('track-active');

        const trackImg = el.querySelector('.onHoverTrack img');
        const singleImg = el.querySelector('.profileSingleOnHover img, .allSingleOnHover img');
        const albumImg = el.querySelector('.albumTrackOnHover img');

        // Сначала возвращаем всем карточкам иконку Play
        if (trackImg) trackImg.src = 'icons/play-track.svg';
        if (singleImg) singleImg.src = 'icons/play-profile-single.svg';
        if (albumImg) albumImg.src = 'icons/play-album.svg';

        // Затем для текущего активного трека ставим класс и актуальную иконку
        const titleEl = el.querySelector('.track-title');
        if (titleEl && normalize(titleEl.textContent) === targetTitle) {
            el.classList.add('track-active');

            if (trackImg) trackImg.src = audio.paused ? 'icons/play-track.svg' : 'icons/pause-track.svg';
            if (singleImg) singleImg.src = audio.paused ? 'icons/play-profile-single.svg' : 'icons/pause-profile-single.svg';
            if (albumImg) albumImg.src = audio.paused ? 'icons/play-album.svg' : 'icons/pause-album.svg';
        }
    });
}


// Прогресс играющего трека
function moveProgress() {
    progress.value = audio.currentTime;
    currentTime.innerHTML = sToStr(Math.round(audio.currentTime));
    trackDuration.innerHTML = sToStr(Math.round(audio.duration));
}


// Время трека
progress.addEventListener('change', function() {
    audio.currentTime = progress.value;
})


// Движение ползунка каждые 1000 мс (1 секунду)
setInterval(moveProgress, 1000);


// Преобразование времени трека в стандартный вид
function sToStr(s) {
  let m = Math.trunc(s / 60) + '';
  s = (s % 60) + '';
  return m.padStart(2, 0) + ':' + s.padStart(2, 0);
}


// Управление аудио
function togglePlay() {
    hasPlaybackStarted = true;
    if(audio.paused) {
        audio.play();
        document.title = `${trackTitle.textContent} - ${trackArtists.textContent}`;
        syncActiveTrackUI();
    } else {
        audio.pause();
    }
}


// Воспроизведение аудио
playButton.addEventListener('click', togglePlay);


// Следующий трек
function nextSong() {
    if(currentSongIndex >= currentPlaylist.length - 1) {
        if(audio.ended) {
            playButton.src = 'icons/main-play-icon.svg';
        }
        return;
    } else {
        currentSongIndex++;
    }

    playButton.src = 'icons/main-pause-icon.svg';
    
    update(currentPlaylist[currentSongIndex], currentPlaylistCover);
    audio.play();
}

// Предыдущий трек
function prevSong() {
    if(currentSongIndex === 0) {
        audio.currentTime = 0;
        return;
    }
    if(audio.currentTime < 5) {
        currentSongIndex--;
        playButton.src = 'icons/main-pause-icon.svg';

        update(currentPlaylist[currentSongIndex], currentPlaylistCover);
        audio.play();
    } else {
        audio.currentTime = 0;
        audio.play();
    }
}

nextButton.addEventListener('click', nextSong);
prevButton.addEventListener('click', prevSong);


// Звук 
const player = document.querySelector('.player');
const changeVolumeBox = player.querySelector('.player__buttons__volume-control__change-volume-box');
const volumeControl = player.querySelector('.player__buttons__volume-control');
const changeVolume = player.querySelector('.player__buttons__volume-control__change-volume-box__change-volume');

volumeButton.addEventListener('mouseenter', () => changeVolumeBox.classList.add('is-active'));
volumeControl.addEventListener('mouseleave', () => changeVolumeBox.classList.remove('is-active'));

let currentVolume = changeVolume.value;

function updateVolumeInterface(volumeValue) {
    audio.volume = volumeValue;
    changeVolume.value = volumeValue;
    const iconSrc = volumeValue == 0 ? 'icons/mute-icon.svg' : 'icons/unmute-icon.svg';
    if(volumeButton) volumeButton.src = iconSrc;
}

changeVolume.addEventListener('input', (event) => {
    const value = event.target.value;
    updateVolumeInterface(value);
    if(value > 0) currentVolume = value; 
})


// Треклист
function renderMainTracklist() {
    const tracklist = document.createElement('div');
    tracklist.classList.add('tracklist');

    allTracks.forEach((item, index)=>{
        const card = createTrackCard({
            track: item,
            cardClass: 'track',
            hoverClass: 'onHoverTrack',
            hoverIcon: 'icons/play-track.svg',
            onClick: ()=> card.classList.contains('track-active') ? togglePlay() : playTrackFromList(allTracks, index, null)
        });
        tracklist.append(card);
    });
    document.querySelector('.playlist').append(tracklist);
}


// Профиль исполнителя
function renderArtistsGrid() {
    const parentBlock = document.querySelector('.artists');
    const fragment = document.createDocumentFragment();

    allArtists.forEach((artist)=>{
        const card = document.createElement('div');
        const img = document.createElement('img');
        const name = document.createElement('div');

        card.classList.add('card', 'page-button');
        card.dataset.tab = 'artist-profile';
        img.classList.add('block_img');

        name.textContent = artist.text;
        img.src = artist.photo;

        card.addEventListener('click', ()=>{
            pushHistory(); // Запоминаем вкладку 'artists'

            openPage('artist-profile');
            card.classList.add('active');

            artistProfileImg.src = artist.photo;
            artistProfileName.textContent = artist.text;

            appendSingle();
            appendAlbum();
        });

        card.append(img, name);
        fragment.append(card);
    });

    parentBlock.append(fragment);
}


// Инициализация плеера
async function initApp() {
    try{
        const [tracksRes, artistsRes, albumsRes] = await Promise.all([fetch('tracks.json'), fetch('artists.json'), fetch('albums.json')]);
        allTracks = await tracksRes.json();
        allArtists = await artistsRes.json();
        allAlbums = await albumsRes.json();

        currentPlaylist = [...allTracks];
        originalPlaylist = [...allTracks];

        renderMainTracklist();
        renderArtistsGrid();
        update(allTracks[0]);

    } catch(error) {
        console.error('Ошибка при загрузке JSON-файлов:', error);
    }
}

initApp();


// Открытие и закрытие модальных окон (обложка и исполнители)
trackArtists.addEventListener('click', (e) => {
    e.stopPropagation();
    artistOpen.classList.toggle('active');
});

trackCover.addEventListener('click', (e) => {
    e.stopPropagation();
    openCover.classList.add('active');
    openCoverBack.classList.add('active');
});


// Синглы и альбомы в профиле
const singlesGrid = document.querySelector('.singles-grid');
const allSinglesTitle = document.querySelector('.all-singles__title');
const allSinglesGrid = document.querySelector('.all-singles__grid');
const profileCategory = document.querySelectorAll('.artist-profile__content__category');
const closeOpenAlbum = document.querySelector('.close-open-album');
const albumsGrid = document.querySelector('.albums-grid');
const albumsOpenGrid = document.querySelector('.album-content__grid');
const allAlbumsTitle = document.querySelector('.all-albums__title');
const allAlbumsGrid = document.querySelector('.all-albums__grid');


function appendSingle() {
    singlesGrid.innerHTML = '';
    const fragment = document.createDocumentFragment();
    const currentArtist = artistProfileName.textContent;
    const artistSingles = allTracks.filter(s => getTrackArtists(s).includes(currentArtist)).slice(0, 5);

    artistSingles.forEach((song, idx) => {
        const card = createTrackCard({
            track: song,
            cardClass: 'single-grid',
            hoverClass: 'profileSingleOnHover',
            hoverIcon: 'icons/play-profile-single.svg',
            onClick: () => card.classList.contains('track-active') ? togglePlay() : playTrackFromList(artistSingles, idx, null)
        });
        fragment.append(card);
    });

    singlesGrid.append(fragment);
    if(profileCategory[0]) {
        profileCategory[0].style.display = artistSingles.length === 0 ? 'none' : 'block';
    }
    syncActiveTrackUI();
}


// Все синглы
function appendAllSingles() {
    allSinglesGrid.innerHTML = '';
    const fragment = document.createDocumentFragment();
    const currentArtist = artistProfileName.textContent;
    const artistSingles = allTracks.filter(s => getTrackArtists(s).includes(currentArtist));

    allSinglesTitle.textContent = `Синглы ${currentArtist}`;

    artistSingles.forEach((song, idx) => {
        const card = createTrackCard({
            track: song,
            cardClass: 'all-single-grid',
            hoverClass: 'allSingleOnHover',
            hoverIcon: 'icons/play-profile-single.svg',
            onClick: () => card.classList.contains('track-active') ? togglePlay() : playTrackFromList(artistSingles, idx, null)
        });
        fragment.append(card);
    });

    allSinglesGrid.append(fragment);
    syncActiveTrackUI();
}


profileCategory[0].addEventListener('click', () => {
    pushHistory();
    appendAllSingles();
});


// Альбомы в профиле
function appendAlbum() {
    albumsGrid.innerHTML = '';
    const fragment = document.createDocumentFragment();
    const currentArtist = artistProfileName.textContent;
    const artistAlbums = allAlbums.filter(a => a.artists.includes(currentArtist)).slice(0, 3);

    artistAlbums.forEach(album => {
        fragment.append(createAlbumCard(album, null, 'artist-profile'));
    });

    albumsGrid.append(fragment);
    if(profileCategory[1]) {
        profileCategory[1].style.display = artistAlbums.length === 0 ? 'none' : 'block';
    }
}


// Все альбомы
function appendAllAlbums() {
    allAlbumsGrid.innerHTML = '';
    const fragment = document.createDocumentFragment();
    const currentArtist = artistProfileName.textContent;
    const artistAlbums = allAlbums.filter(a => a.artists.includes(currentArtist));

    allAlbumsTitle.textContent = `Альбомы ${currentArtist}`;

    artistAlbums.forEach(album => {
        fragment.append(createAlbumCard(album, 'all-albums__grid__album__cover', 'artists-albums'));
    });

    allAlbumsGrid.append(fragment);
}

profileCategory[1].addEventListener('click', () => {
    pushHistory();
    appendAllAlbums();
});


// Создание карточки альбома
function createAlbumCard(album, imgClass, backTab) {
    const card = document.createElement('div');
    const img = document.createElement('img');
    const title = document.createElement('div');
    const hover = document.createElement('div');
    const hoverImg = document.createElement('img');

    card.classList.add('all-albums__grid__album', 'page-button');
    card.dataset.tab = 'open-album';
    if(imgClass) img.classList.add(imgClass);
    title.classList.add('all-albums__grid__album__title');
    hover.classList.add('albumOnHover');

    img.src = album.cover;
    title.textContent = album.title;
    hoverImg.src = 'icons/play-album.svg';

    hover.append(hoverImg);
    card.append(img, title, hover);
    card.addEventListener('click', () => openAlbumView(album, backTab));

    return card;
}


// Открытие альбома
function renderAlbumContent(album, backTab) {
    currentOpenedAlbum = album;
    closeOpenAlbum.dataset.tab = backTab;
    albumsOpenGrid.innerHTML = '';

    document.querySelector('.album-content__header__cover').src = album.cover;
    document.querySelector('.album-content__header__desc__title').textContent = album.title;
    document.querySelector('.album-content__header__desc__artists').textContent = album.artists.join(', ');
    document.querySelector('.album-content__header__desc__date').textContent = album.date || '';

    const fragment = document.createDocumentFragment();
    const frozenSongs = [...album.allTracks];
    const frozenCover = album.cover;

    frozenSongs.forEach((song, i) => {
        const artistsText = Array.isArray(song.artists) ? song.artists.join(', ') : album.artists.join(', ');
        const card = createTrackCard({
            track: song,
            cover: frozenCover,
            artistName: artistsText,
            cardClass: 'album-grid',
            hoverClass: 'albumTrackOnHover',
            hoverIcon: 'icons/play-album.svg',
            onClick: () => card.classList.contains('track-active') ? togglePlay() : playTrackFromList(frozenSongs, i, frozenCover)
        });
        fragment.append(card);
    });

    albumsOpenGrid.append(fragment);
    syncActiveTrackUI();
}

function openAlbumView(album, backTab) {
    pushHistory(); // Запоминаем экран до открытия альбома
    openPage('open-album');
    renderAlbumContent(album, backTab);
}


// Обработчик кликов по документу (модальные окна, навигация и громкость)
document.addEventListener('click', (event) => {
    // Закрытие модальных окон (артисты и увеличенная обложка)
    if(event.target.closest('.artist-open__close')) {
        artistOpen.classList.remove('active');
    }
    if(event.target.closest('.close-open-cover') || event.target === openCoverBack) {
        openCover.classList.remove('active');
        openCoverBack.classList.remove('active');
    }
    if(artistOpen.classList.contains('active') && !artistOpen.contains(event.target) && event.target !== trackArtists) {
        artistOpen.classList.remove('active');
    }

    // Включение / выключение звука (Mute)
    const clickedVolumeBtn = event.target.closest('.player__buttons__volume-control__volume');
    if(clickedVolumeBtn) {
        event.stopPropagation();
        if(audio.volume > 0) {
            currentVolume = audio.volume;
            updateVolumeInterface(0);
        } else {
            const returnVolume = currentVolume > 0 ? currentVolume : 1;
            updateVolumeInterface(returnVolume);
        }

        return;
    }

    // Навигация по боковому меню (очищаем историю при переходе на главные вкладки)
    const panelBtn = event.target.closest('.panel-button');
    if (panelBtn) {
        navigationHistory = [];
        document.querySelectorAll('.panel-button').forEach(b => b.classList.remove('active'));
        panelBtn.classList.add('active');
        openPage(panelBtn.dataset.tab);
        return;
    }

    // Кнопки возврата назад (закрытие профиля, альбома, списков всех синглов/альбомов)
    if (event.target.closest('.back-button')) {
        goBack();
        return;
    }

    // Остальные внутренние кнопки страниц
    const pageBtn = event.target.closest('.page-button');
    if (pageBtn && pageBtn.dataset.tab) {
        openPage(pageBtn.dataset.tab);
        pageBtn.classList.add('active');
    }
});


// Перемешивание треков
mixButton.addEventListener('click', () => {
    if (currentPlaylist.length <= 1) return;
    isShuffled = !isShuffled;

    const currentTrack = currentPlaylist[currentSongIndex];

    if (isShuffled) {
        // Оставляем текущий трек на 0-й позиции, а остальные перемешиваем
        const remainingTracks = currentPlaylist.filter((_, i) => i !== currentSongIndex);
        for (let i = remainingTracks.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [remainingTracks[i], remainingTracks[j]] = [remainingTracks[j], remainingTracks[i]];
        }
        currentPlaylist = [currentTrack, ...remainingTracks];
        currentSongIndex = 0;

        mixButton.classList.add('shuffled-active');
        mixButton.src = 'icons/mix-icon-active.svg';
    } else {
        // Возвращаем исходный порядок и находим актуальный индекс текущего трека
        currentPlaylist = [...originalPlaylist];
        currentSongIndex = currentPlaylist.findIndex(s => s.title === currentTrack.title);

        mixButton.classList.remove('shuffled-active');
        mixButton.src = 'icons/mix-icon.svg';
    }
});


// Повтор трека
repeatButton.addEventListener('click', () => {
    isRepeated = !isRepeated;
    repeatButton.src = isRepeated ? 'icons/loop-icon-active.svg' : 'icons/loop-icon.svg';
});


// Системное событие окончания трека
audio.addEventListener('ended', () => {
    if(isRepeated) {
        audio.currentTime = 0;
        audio.play();
    } else {
        nextSong();
    }
});


// Синхронизация иконок и состояний при измении классов и потока
audio.addEventListener('play', () => {
    playButton.src = 'icons/main-pause-icon.svg';

    const trackActive = document.querySelector('.track.track-active .onHoverTrack img');
    if(trackActive) trackActive.src = 'icons/pause-track.svg';
    
    const albumActive = document.querySelector('.album-grid.track-active .albumTrackOnHover img');
    if(albumActive) albumActive.src = 'icons/pause-album.svg';
    
    const singleActive = document.querySelector('.single-grid.track-active .profileSingleOnHover img');
    if(singleActive) singleActive.src = 'icons/pause-profile-single.svg';
    
    const allSingleActive = document.querySelector('.all-single-grid.track-active .allSingleOnHover img');
    if(allSingleActive) allSingleActive.src = 'icons/pause-profile-single.svg';
});

audio.addEventListener('pause', () => {
    playButton.src = 'icons/main-play-icon.svg';

    const trackActive = document.querySelector('.track.track-active .onHoverTrack img');
    if(trackActive) trackActive.src = 'icons/play-track.svg';
    
    const albumActive = document.querySelector('.album-grid.track-active .albumTrackOnHover img');
    if(albumActive) albumActive.src = 'icons/play-album.svg';
    
    const singleActive = document.querySelector('.single-grid.track-active .profileSingleOnHover img');
    if(singleActive) singleActive.src = 'icons/play-profile-single.svg';
    
    const allSingleActive = document.querySelector('.all-single-grid.track-active .allSingleOnHover img');
    if(allSingleActive) allSingleActive.src = 'icons/play-profile-single.svg';
});