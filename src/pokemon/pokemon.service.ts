import { BadRequestException, Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { CreatePokemonDto } from './dto/create-pokemon.dto';
import { UpdatePokemonDto } from './dto/update-pokemon.dto';
import { isValidObjectId, Model } from 'mongoose';
import { Pokemon } from './entities/pokemon.entity';
import { InjectModel } from '@nestjs/mongoose';

@Injectable()
export class PokemonService {

  constructor(
    @InjectModel( Pokemon.name )
    private readonly pokemonModel: Model<Pokemon>
  ){}

  async create(createPokemonDto: CreatePokemonDto) {
    createPokemonDto.name = createPokemonDto.name.toLocaleLowerCase();

    try {
      const pokemon = await this.pokemonModel.create( createPokemonDto );
      return pokemon;
    } catch (error: any) {//tuve que sacar el any para que pueda acceder directamente a error.code. Ya que sin eso no sirve, sin antes hacer una comprobación o un cast.    
      this.handleExceptions(error);
    }

  }

  findAll() {
    return `This action returns all pokemon`;
  }

  async findOne(term: string): Promise<Pokemon | null> {
    let pokemon: Pokemon | null;

    if ( !isNaN(+term) ){//si es número
      pokemon = await this.pokemonModel.findOne({ no: +term });
    }else{
      pokemon = null;
    }

    //MongoID
    if ( !pokemon && isValidObjectId(term) ){
      pokemon = await this.pokemonModel.findById(term);
    }

    //Name
    if (!pokemon){
      pokemon = await this.pokemonModel.findOne({name: term.toLowerCase().trim()});
    }

    if ( !pokemon )
      throw new NotFoundException(`Pokemon with id, name or no "${ term }" not found`);

    return pokemon;
  }

  async update(term: string, updatePokemonDto: UpdatePokemonDto) {
    const pokemon = await this.findOne(term);
    if (updatePokemonDto.name)
      updatePokemonDto.name = updatePokemonDto.name.toLowerCase();

    try {
      //actualizando en BD
      await pokemon?.updateOne(updatePokemonDto, {new: true}); //El {new: true} es par aque me devuelva el nuevo con la actualización

      //return pokemon; //con esto no se obtiene el pokemon que estamos esperando, se actualiza en BD, pero en el postman mostrará el antiguo

      //para que se refleje en postman después de la actualización:
      return { ...pokemon?.toJSON(), ...updatePokemonDto }; 
    } catch (error: any) {
      this.handleExceptions(error);
    }
  }

  async remove(id: string) {
    //una forma
    // const pokemon = await this.findOne(id);
    // await pokemon?.deleteOne();//borra por el que sea id, term, name. Luego en el parse-mongo-id.pepe.ts se controla que sea solo por el id de mongo, pero ese control se puede sacar para que sea por las formas mencionadas antes
    // return id;

    //Esta es una forma
    //const result = await this.pokemonModel.findByIdAndDelete(id); //va directo a eliminar el registro de mongo

    //Esta es mejor, pero no depurado
    //const result = await this.pokemonModel.deleteOne({ _id: id }); //_id es el campo id que genera mongoDB

    //Acá depurado desestructurando, ya que ahora podemos saber si fue eliminado o no con la respuesta
     const { deletedCount } = await this.pokemonModel.deleteOne({ _id: id });
     if ( deletedCount === 0 ){
       throw new BadRequestException(`Pokemon with id "${ id }" not found`);
     }

    return;
  }

  private handleExceptions(error: any){
      if (error.code === 11000){
        throw new BadRequestException(`Pokemon exists in db ${JSON.stringify(error.keyValue)}`);    
      }
      console.log(error);
      throw new InternalServerErrorException(`Can't create Pokemon - Check server logs`);
  }

}
